import { describe, expect, it } from "vitest";
import {
  GmailApiError,
  type GmailApi,
  type GmailHistoryPage,
  type GmailMessageListPage,
} from "./client";
import type { GmailMessage, ParsedEmail } from "./message";
import { analyzeEmails } from "../ai/analyze";
import { BACKFILL_DAYS, syncMailbox } from "./sync";

const NOW = new Date(Date.UTC(2026, 11, 11, 3, 0, 0));
const sec = (date: Date) => Math.floor(date.getTime() / 1000);

/** 偽の Gmail。メッセージ・history・検索結果を決めておき、呼ばれた内容を記録する */
class FakeGmail implements GmailApi {
  messages = new Map<string, GmailMessage>();
  history: GmailHistoryPage[] = [];
  historyExpired = false;
  profileHistoryId = "9000";
  listResults: GmailMessageListPage[] = [];
  calls: string[] = [];

  addMessage(id: string, options: { subject?: string; receivedAt?: Date; labels?: string[] } = {}) {
    this.messages.set(id, {
      id,
      labelIds: options.labels ?? ["INBOX"],
      internalDate: String((options.receivedAt ?? NOW).getTime()),
      payload: {
        mimeType: "text/plain",
        headers: [
          { name: "Subject", value: options.subject ?? `一次面接のご案内 ${id}` },
          { name: "From", value: "採用担当 <saiyo@example.co.jp>" },
        ],
        body: { data: btoa("body") },
      },
    });
  }

  async getProfile() {
    this.calls.push("getProfile");
    return { emailAddress: "me@example.com", historyId: this.profileHistoryId };
  }

  async listHistory(startHistoryId: string, pageToken?: string) {
    this.calls.push(`listHistory:${startHistoryId}:${pageToken ?? ""}`);
    if (this.historyExpired) throw new GmailApiError(404, "too old");
    const index = pageToken ? Number(pageToken) : 0;
    return this.history[index] ?? { historyId: startHistoryId };
  }

  async listMessages(query: string, maxResults: number) {
    this.calls.push(`listMessages:${query}:${maxResults}`);
    return this.listResults.shift() ?? {};
  }

  async getMessage(id: string) {
    this.calls.push(`getMessage:${id}`);
    const message = this.messages.get(id);
    if (!message) throw new GmailApiError(404, "not found");
    return message;
  }
}

function historyPage(
  records: { id: string; messages: { id: string; labels?: string[] }[] }[],
  historyId: string,
  nextPageToken?: string,
): GmailHistoryPage {
  return {
    history: records.map((r) => ({
      id: r.id,
      messagesAdded: r.messages.map((m) => ({
        message: { id: m.id, labelIds: m.labels ?? ["INBOX"] },
      })),
    })),
    historyId,
    nextPageToken,
  };
}

async function run(
  gmail: FakeGmail,
  state: Parameters<typeof syncMailbox>[0]["state"],
  maxMessages = 10,
) {
  const saved: ParsedEmail[] = [];
  const result = await syncMailbox({
    gmail,
    state,
    maxMessages,
    now: NOW,
    // AI のキーがないときと同じ（仮ルールで判定）
    analyze: (emails) => analyzeEmails(emails, null),
    saveEmail: async (email) => {
      saved.push(email);
    },
  });
  return { result, saved: saved.map((e) => e.gmailMessageId) };
}

describe("syncMailbox：初回", () => {
  it("取得位置を Gmail から受け取り、直近 30 日分を取り込む", async () => {
    const gmail = new FakeGmail();
    gmail.addMessage("a", { receivedAt: new Date(NOW.getTime() - 1000) });
    gmail.addMessage("b", { subject: "ご注文の商品を発送しました" });
    gmail.listResults = [{ messages: [{ id: "a" }, { id: "b" }] }];

    const { result, saved } = await run(gmail, { historyId: null, backfillBefore: null });

    expect(saved).toEqual(["a"]); // 就活メールだけ
    expect(result).toMatchObject({ historyId: "9000", backfillBefore: null, fetched: 2, saved: 1 });
    const after = sec(new Date(NOW.getTime() - BACKFILL_DAYS * 86400_000));
    expect(gmail.calls).toContain(
      `listMessages:after:${after} before:${sec(NOW)} -in:sent -in:drafts -in:chats:10`,
    );
  });

  it("上限を超えるときは続きの位置を覚え、次の回にそこから取る", async () => {
    const gmail = new FakeGmail();
    const t1 = new Date(NOW.getTime() - 10_000);
    const t2 = new Date(NOW.getTime() - 20_000);
    gmail.addMessage("new", { receivedAt: t1 });
    gmail.addMessage("old", { receivedAt: t2 });
    gmail.listResults = [{ messages: [{ id: "new" }, { id: "old" }], nextPageToken: "more" }];

    const first = await run(gmail, { historyId: null, backfillBefore: null }, 2);
    expect(first.result.backfillBefore).toEqual(t2);
    expect(first.result.historyId).toBe("9000");

    // 2 回目：差分（何もなし）のあと、t2 より前から続きを取る
    gmail.addMessage("older", { receivedAt: new Date(NOW.getTime() - 30_000) });
    gmail.listResults = [{ messages: [{ id: "older" }] }];
    const second = await run(gmail, first.result, 2);
    expect(gmail.calls.some((c) => c.includes(`before:${Math.ceil(t2.getTime() / 1000)} `))).toBe(
      true,
    );
    expect(second.saved).toEqual(["older"]);
    expect(second.result.backfillBefore).toBeNull();
  });

  it("同じ秒にメールが詰まっていても先へ進む", async () => {
    const gmail = new FakeGmail();
    const sameSecond = new Date(Date.UTC(2026, 11, 10, 0, 0, 0, 500));
    gmail.addMessage("x", { receivedAt: sameSecond });
    gmail.listResults = [{ messages: [{ id: "x" }], nextPageToken: "more" }];
    const backfillBefore = new Date(Date.UTC(2026, 11, 10, 0, 0, 0, 900));

    const { result } = await run(gmail, { historyId: "100", backfillBefore }, 1);
    // 次は before:<その秒> になり、その秒のメールは読まない（同じ範囲を読み続けない）
    expect(result.backfillBefore).toEqual(new Date(Date.UTC(2026, 11, 10, 0, 0, 0)));
  });
});

describe("syncMailbox：差分取得", () => {
  it("前回より後に届いたメールだけを読み、取得位置を進める", async () => {
    const gmail = new FakeGmail();
    gmail.addMessage("m1");
    gmail.addMessage("m2");
    gmail.history = [
      historyPage(
        [
          { id: "101", messages: [{ id: "m1" }] },
          { id: "102", messages: [{ id: "sent", labels: ["SENT"] }] },
          { id: "103", messages: [{ id: "m2" }, { id: "m1" }] },
        ],
        "105",
      ),
    ];

    const { result, saved } = await run(gmail, { historyId: "100", backfillBefore: null });

    expect(saved).toEqual(["m1", "m2"]); // 送信済みは読まない・同じメールは 1 回だけ
    expect(result).toMatchObject({ historyId: "105", backfillBefore: null, fetched: 2 });
    expect(gmail.calls).not.toContain("getMessage:sent");
    expect(gmail.calls.some((c) => c.startsWith("listMessages"))).toBe(false);
  });

  it("history の続きのページも読む", async () => {
    const gmail = new FakeGmail();
    gmail.addMessage("m1");
    gmail.addMessage("m2");
    gmail.history = [
      historyPage([{ id: "101", messages: [{ id: "m1" }] }], "110", "1"),
      historyPage([{ id: "102", messages: [{ id: "m2" }] }], "110"),
    ];
    const { result, saved } = await run(gmail, { historyId: "100", backfillBefore: null });
    expect(saved).toEqual(["m1", "m2"]);
    expect(result.historyId).toBe("110");
  });

  it("上限を超えるときは、処理し終えた記録の位置までしか進めない", async () => {
    const gmail = new FakeGmail();
    for (const id of ["m1", "m2", "m3"]) gmail.addMessage(id);
    gmail.history = [
      historyPage(
        [
          { id: "101", messages: [{ id: "m1" }] },
          { id: "102", messages: [{ id: "m2" }] },
          { id: "103", messages: [{ id: "m3" }] },
        ],
        "105",
      ),
    ];
    const first = await run(gmail, { historyId: "100", backfillBefore: null }, 2);
    expect(first.saved).toEqual(["m1", "m2"]);
    expect(first.result.historyId).toBe("102");
  });

  it("取得位置が古すぎる（404）ときは、直近 30 日分を取り直す", async () => {
    const gmail = new FakeGmail();
    gmail.historyExpired = true;
    gmail.addMessage("a");
    gmail.listResults = [{ messages: [{ id: "a" }] }];

    const { result, saved } = await run(gmail, { historyId: "1", backfillBefore: null });
    expect(saved).toEqual(["a"]);
    expect(result).toMatchObject({ historyId: "9000", backfillBefore: null });
  });

  it("読む前に消されたメールは飛ばす", async () => {
    const gmail = new FakeGmail();
    gmail.history = [historyPage([{ id: "101", messages: [{ id: "deleted" }] }], "101")];
    const { result, saved } = await run(gmail, { historyId: "100", backfillBefore: null });
    expect(saved).toEqual([]);
    expect(result.historyId).toBe("101");
  });

  it("Gmail が一時的に失敗したら取得位置を進めずにエラーにする", async () => {
    const gmail = new FakeGmail();
    gmail.history = [historyPage([{ id: "101", messages: [{ id: "m1" }] }], "101")];
    gmail.getMessage = async () => {
      throw new GmailApiError(503, "unavailable");
    };
    await expect(run(gmail, { historyId: "100", backfillBefore: null })).rejects.toThrow(
      GmailApiError,
    );
  });
});

describe("syncMailbox：まとめて判定", () => {
  it("読んだメールを 1 回でまとめて判定し、就活メールだけを結果と一緒に保存する", async () => {
    const gmail = new FakeGmail();
    gmail.addMessage("m1");
    gmail.addMessage("m2", { subject: "今週のおすすめ" });
    gmail.history = [historyPage([{ id: "101", messages: [{ id: "m1" }, { id: "m2" }] }], "101")];
    const calls: string[][] = [];
    const saved: [string, string | null][] = [];
    await syncMailbox({
      gmail,
      state: { historyId: "100", backfillBefore: null },
      maxMessages: 10,
      now: NOW,
      analyze: async (emails) => {
        calls.push(emails.map((e) => e.gmailMessageId));
        return emails.map((e) => ({
          isJobHunting: e.gmailMessageId === "m2", // AI はルールと違う判定もできる
          companyName: "千歳化学",
          schedules: [],
        }));
      },
      saveEmail: async (email, analysis) => {
        saved.push([email.gmailMessageId, analysis.companyName]);
      },
    });
    expect(calls).toEqual([["m1", "m2"]]);
    expect(saved).toEqual([["m2", "千歳化学"]]);
  });

  it("判定が失敗したら取得位置を進めずにエラーにする", async () => {
    const gmail = new FakeGmail();
    gmail.addMessage("m1");
    gmail.history = [historyPage([{ id: "101", messages: [{ id: "m1" }] }], "101")];
    await expect(
      syncMailbox({
        gmail,
        state: { historyId: "100", backfillBefore: null },
        maxMessages: 10,
        now: NOW,
        analyze: async () => {
          throw new Error("Gemini 429");
        },
        saveEmail: async () => undefined,
      }),
    ).rejects.toThrow("Gemini 429");
  });
});
