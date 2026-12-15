import { describe, expect, it, vi } from "vitest";
import {
  BATCH_SIZE,
  BODY_CHARS,
  analyzeEmails,
  buildUserPrompt,
  parseAnalysis,
  type AnalyzeInput,
} from "./analyze";

const RECEIVED = new Date("2026-12-10T01:00:00Z"); // 日本時間 12/10 10:00

function input(over: Partial<AnalyzeInput> = {}): AnalyzeInput {
  return {
    subject: "一次面接のご案内",
    fromName: "採用担当",
    fromAddress: "saiyo@example.co.jp",
    receivedAt: RECEIVED,
    body: "一次面接を 12月20日 14:00 から行います。",
    ...over,
  };
}

describe("buildUserPrompt", () => {
  it("番号・受信日時（日本時間）・差出人・件名・本文を並べ、長い本文は切る", () => {
    const text = buildUserPrompt([input(), input({ body: "あ".repeat(BODY_CHARS + 10) })]);
    expect(text).toContain("### メール index=0");
    expect(text).toContain("受信日時（日本時間）：2026-12-10 10:00");
    expect(text).toContain("差出人：採用担当 <saiyo@example.co.jp>");
    expect(text).toContain("### メール index=1");
    expect(text).toContain("（以下省略）");
    expect(text).not.toContain("あ".repeat(BODY_CHARS + 1));
  });
});

describe("parseAnalysis", () => {
  it("答えを入力の順番にそろえ、日時のタイムゾーンがなければ日本時間として読む", () => {
    const raw = {
      results: [
        { index: 1, isJobHunting: false, companyName: null, schedules: [] },
        {
          index: 0,
          isJobHunting: true,
          companyName: " 株式会社千歳化学 ",
          schedules: [
            { title: "一次面接", kind: "selection", startsAt: "2026-12-20T14:00:00" },
            { title: "一次面接", kind: "selection", startsAt: "2026-12-20T14:00:00+09:00" },
          ],
        },
      ],
    };
    const [first, second] = parseAnalysis(raw, [input(), input()]);
    expect(first).toEqual({
      isJobHunting: true,
      companyName: "株式会社千歳化学",
      schedules: [
        { title: "一次面接", kind: "selection", startsAt: new Date("2026-12-20T05:00:00Z") },
      ],
    });
    expect(second).toEqual({ isJobHunting: false, companyName: null, schedules: [] });
  });

  it("おかしい予定（種類・日時・過去・遠すぎる未来・空の内容）は捨てる", () => {
    const raw = {
      results: [
        {
          index: 0,
          isJobHunting: true,
          companyName: null,
          schedules: [
            { title: "締切", kind: "unknown", startsAt: "2026-12-20T23:59:00+09:00" },
            { title: "締切", kind: "deadline", startsAt: "来週" },
            { title: "去年の説明会", kind: "event", startsAt: "2025-12-01T10:00:00+09:00" },
            { title: "遠い", kind: "event", startsAt: "2028-12-01T10:00:00+09:00" },
            { title: " ", kind: "deadline", startsAt: "2026-12-20T23:59:00+09:00" },
            { title: "ES締切", kind: "deadline", startsAt: "2026-12-14T23:59:00+09:00" },
          ],
        },
      ],
    };
    expect(parseAnalysis(raw, [input()])[0].schedules).toEqual([
      { title: "ES締切", kind: "deadline", startsAt: new Date("2026-12-14T14:59:00Z") },
    ]);
  });

  it("答えがない・形がおかしいメールは仮ルールで判定する（予定は取り出さない）", () => {
    const results = parseAnalysis({ results: [{ index: 5 }] }, [
      input(),
      input({ subject: "ご注文の商品を発送しました" }),
    ]);
    expect(results.map((r) => r.isJobHunting)).toEqual([true, false]);
    expect(results.every((r) => r.schedules.length === 0)).toBe(true);
    expect(parseAnalysis("broken", [input()])[0].isJobHunting).toBe(true);
  });
});

describe("analyzeEmails", () => {
  it("AI のキーがなければ仮ルールで判定する", async () => {
    const results = await analyzeEmails([input(), input({ subject: "新着セール" })], null);
    expect(results.map((r) => r.isJobHunting)).toEqual([true, false]);
  });

  it("10 通ずつまとめて AI に送る", async () => {
    const generate = vi.fn(async ({ user }: { user: string }) => ({
      results: [...user.matchAll(/index=(\d+)/g)].map((m) => ({
        index: Number(m[1]),
        isJobHunting: true,
        companyName: null,
        schedules: [],
      })),
    }));
    const inputs = Array.from({ length: BATCH_SIZE + 3 }, () => input());
    const results = await analyzeEmails(inputs, generate);
    expect(generate).toHaveBeenCalledTimes(2);
    expect(results).toHaveLength(BATCH_SIZE + 3);
  });

  it("AI が失敗したらエラーにする（次の回にやり直す）", async () => {
    const generate = vi.fn(async () => {
      throw new Error("429");
    });
    await expect(analyzeEmails([input()], generate)).rejects.toThrow("429");
  });
});
