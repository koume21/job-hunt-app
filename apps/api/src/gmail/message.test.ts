import { describe, expect, it } from "vitest";
import {
  decodeMimeWords,
  extractBody,
  htmlToText,
  isIncomingMessage,
  parseFrom,
  parseGmailMessage,
  type GmailMessage,
} from "./message";

/** UTF-8 の文字列を Gmail API と同じ base64url にする */
function b64url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

describe("parseFrom", () => {
  it("名前とアドレスに分ける", () => {
    expect(parseFrom('"株式会社サンプル 採用担当" <saiyo@example.co.jp>')).toEqual({
      name: "株式会社サンプル 採用担当",
      address: "saiyo@example.co.jp",
    });
  });

  it("アドレスだけのとき名前は null", () => {
    expect(parseFrom("saiyo@example.co.jp")).toEqual({
      name: null,
      address: "saiyo@example.co.jp",
    });
    expect(parseFrom("<saiyo@example.co.jp>")).toEqual({
      name: null,
      address: "saiyo@example.co.jp",
    });
  });

  it("エンコードされた名前を直す", () => {
    expect(parseFrom("=?ISO-2022-JP?B?GyRCMGw8IUxMQFwkTiQ0MEZGYhsoQg==?= <a@example.com>")).toEqual(
      {
        name: "一次面接のご案内",
        address: "a@example.com",
      },
    );
  });
});

describe("decodeMimeWords", () => {
  it("B エンコード（ISO-2022-JP）と Q エンコード（UTF-8）を直す", () => {
    expect(decodeMimeWords("=?ISO-2022-JP?B?GyRCMGw8IUxMQFwkTiQ0MEZGYhsoQg==?=")).toBe(
      "一次面接のご案内",
    );
    expect(decodeMimeWords("=?UTF-8?Q?=E9=81=B8=E8=80=83_A?=")).toBe("選考 A");
  });

  it("隣り合う単語の間の空白は消し、普通の文字はそのまま", () => {
    expect(decodeMimeWords("【重要】 =?UTF-8?B?6YG4?= =?UTF-8?B?6ICD?=")).toBe("【重要】 選考");
  });
});

describe("htmlToText", () => {
  it("タグを消し、改行とリンクを残す", () => {
    const html = `<html><head><style>p{color:red}</style><title>t</title></head><body>
      <p>山田様</p><p>一次面接のご案内です。<br>日時：12月20日 10:00</p>
      <a href="https://example.com/entry">マイページ</a>
      <script>alert(1)</script></body></html>`;
    const text = htmlToText(html);
    expect(text).toContain("山田様");
    expect(text).toContain("一次面接のご案内です。\n日時：12月20日 10:00");
    expect(text).toContain("マイページ (https://example.com/entry)");
    expect(text).not.toContain("<");
    expect(text).not.toContain("alert");
    expect(text).not.toContain("color:red");
  });

  it("文字参照を直す。javascript: のリンクは URL を残さない", () => {
    expect(htmlToText("A&amp;B &lt;C&gt; &#12354;&#x3044; &nbsp;")).toBe("A&B <C> あい");
    expect(htmlToText('<a href="javascript:alert(1)">押す</a>')).toBe("押す");
  });
});

describe("extractBody", () => {
  it("multipart/alternative では text/plain を優先する", () => {
    const message: GmailMessage = {
      id: "m1",
      payload: {
        mimeType: "multipart/alternative",
        parts: [
          { mimeType: "text/plain", body: { data: b64url("テキスト版\r\n本文") } },
          { mimeType: "text/html", body: { data: b64url("<p>HTML版</p>") } },
        ],
      },
    };
    expect(extractBody(message)).toBe("テキスト版\n本文");
  });

  it("入れ子の multipart の中の HTML だけでも本文を作る", () => {
    const message: GmailMessage = {
      id: "m2",
      payload: {
        mimeType: "multipart/mixed",
        parts: [
          {
            mimeType: "multipart/related",
            parts: [{ mimeType: "text/html", body: { data: b64url("<div>HTMLだけ</div>") } }],
          },
        ],
      },
    };
    expect(extractBody(message)).toBe("HTMLだけ");
  });

  it("charset（ISO-2022-JP・Shift_JIS）に合わせてデコードする", () => {
    const iso: GmailMessage = {
      id: "m3",
      payload: {
        mimeType: "text/plain",
        headers: [{ name: "Content-Type", value: 'text/plain; charset="ISO-2022-JP"' }],
        body: {
          data: "GyRCM3Q8MDJxPFIlNSVzJVclaxsoQgobJEJBKjlNRnxEeCEnGyhCMTIbJEI3bhsoQjIwGyRCRnwbKEI=",
        },
      },
    };
    expect(extractBody(iso)).toBe("株式会社サンプル\n選考日程：12月20日");

    const sjis: GmailMessage = {
      id: "m4",
      payload: {
        mimeType: "text/plain",
        headers: [{ name: "content-type", value: "text/plain; charset=Shift_JIS" }],
        body: { data: "kOCWvonvgsyCqJJtgueCuQ" },
      },
    };
    expect(extractBody(sjis)).toBe("説明会のお知らせ");
  });

  it("添付ファイルのテキストは本文にしない", () => {
    const message: GmailMessage = {
      id: "m5",
      payload: {
        mimeType: "multipart/mixed",
        parts: [
          { mimeType: "text/plain", filename: "memo.txt", body: { data: b64url("添付") } },
          { mimeType: "text/plain", filename: "", body: { data: b64url("本文") } },
        ],
      },
    };
    expect(extractBody(message)).toBe("本文");
  });

  it("本文がなければ snippet を使う", () => {
    expect(
      extractBody({ id: "m6", snippet: "A &amp; B", payload: { mimeType: "text/plain" } }),
    ).toBe("A & B");
  });
});

describe("parseGmailMessage", () => {
  it("件名・差出人・受信日時・本文を取り出す", () => {
    const parsed = parseGmailMessage({
      id: "abc123",
      internalDate: String(Date.UTC(2026, 11, 10, 1, 2, 3)),
      payload: {
        mimeType: "text/plain",
        headers: [
          { name: "Subject", value: "一次面接のご案内" },
          { name: "From", value: "採用担当 <saiyo@example.co.jp>" },
        ],
        body: { data: b64url("本文です") },
      },
    });
    expect(parsed).toEqual({
      gmailMessageId: "abc123",
      subject: "一次面接のご案内",
      fromName: "採用担当",
      fromAddress: "saiyo@example.co.jp",
      receivedAt: new Date(Date.UTC(2026, 11, 10, 1, 2, 3)),
      body: "本文です",
    });
  });

  it("件名がなければ（件名なし）にする", () => {
    expect(parseGmailMessage({ id: "x", internalDate: "1" }).subject).toBe("（件名なし）");
  });
});

describe("isIncomingMessage", () => {
  it("送信済み・下書き・迷惑メール・ゴミ箱は除く", () => {
    expect(isIncomingMessage({ labelIds: ["INBOX", "UNREAD"] })).toBe(true);
    expect(isIncomingMessage({ labelIds: ["CATEGORY_UPDATES"] })).toBe(true);
    expect(isIncomingMessage({})).toBe(true);
    for (const label of ["SENT", "DRAFT", "SPAM", "TRASH"]) {
      expect(isIncomingMessage({ labelIds: ["INBOX", label] })).toBe(false);
    }
  });
});
