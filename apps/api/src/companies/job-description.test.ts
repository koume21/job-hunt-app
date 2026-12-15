import { describe, expect, it, vi } from "vitest";
import {
  MAX_TEXT_LENGTH,
  extractMainText,
  fetchJobDescription,
  isFetchableUrl,
  looksLikeJobDescription,
} from "./job-description";

const JOB_TEXT =
  "募集要項\n職種：総合職\n仕事内容：新製品の企画・開発に携わっていただきます。" +
  "勤務地：東京本社。給与：月給25万円。休日：土日祝。".repeat(10);

function page(body: string, headers: Record<string, string> = {}) {
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", ...headers },
  });
}

describe("isFetchableUrl（SSRF 対策）", () => {
  it.each(["https://example.co.jp/recruit", "http://recruit.example.com/2028/"])(
    "%s は取りに行く",
    (u) => {
      expect(isFetchableUrl(u)).toBe(true);
    },
  );

  it.each([
    "ftp://example.com",
    "javascript:alert(1)",
    "http://localhost:8787/api/me",
    "http://127.0.0.1/",
    "http://10.0.0.1/",
    "http://172.16.5.4/",
    "http://192.168.1.1/",
    "http://169.254.169.254/latest/meta-data",
    "http://[::1]/",
    "http://intranet/",
    "http://db.internal/",
    "https://user:pass@example.com/",
    "not a url",
  ])("%s は取りに行かない", (u) => {
    expect(isFetchableUrl(u)).toBe(false);
  });
});

describe("extractMainText", () => {
  it("main があればその中だけ。メニュー・スクリプトは除く", () => {
    const html = `<html><head><title>t</title></head><body>
      <nav>トップ 会社概要 採用情報</nav>
      <main><h1>募集要項</h1><table><tr><th>職種</th><td>総合職</td></tr></table>
      <script>track()</script></main><footer>© 2026</footer></body></html>`;
    const text = extractMainText(html);
    expect(text).toContain("募集要項");
    expect(text).toContain("職種 総合職");
    expect(text).not.toContain("会社概要");
    expect(text).not.toContain("track");
    expect(text).not.toContain("©");
  });
});

describe("looksLikeJobDescription", () => {
  it("短すぎる・募集要項の言葉がないものは使えない", () => {
    expect(looksLikeJobDescription(JOB_TEXT)).toBe(true);
    expect(looksLikeJobDescription("募集要項")).toBe(false);
    expect(looksLikeJobDescription("ニュース".repeat(100))).toBe(false);
  });
});

describe("fetchJobDescription", () => {
  it("HTML から本文を取り出す", async () => {
    const fetchFn = vi.fn(async () => page(`<main>${JOB_TEXT}</main>`));
    const result = await fetchJobDescription("https://example.com/recruit", fetchFn);
    expect(result).toEqual({ ok: true, text: JOB_TEXT.trim() });
  });

  it("Shift_JIS のページも読む（meta の charset）", async () => {
    // "募集要項" を Shift_JIS にしたもの ＋ 本文は ASCII（長さを稼ぐ）
    const sjis = new Uint8Array([0x95, 0xe5, 0x8f, 0x57, 0x97, 0x76, 0x8d, 0x80]);
    const head = new TextEncoder().encode('<meta charset="Shift_JIS"><main>');
    const tail = new TextEncoder().encode(" requirements ".repeat(20) + "</main>");
    const body = new Uint8Array([...head, ...sjis, ...tail]);
    const fetchFn = vi.fn(
      async () => new Response(body, { headers: { "content-type": "text/html" } }),
    );
    const result = await fetchJobDescription("https://example.com/", fetchFn);
    expect(result.ok && result.text.startsWith("募集要項")).toBe(true);
  });

  it("長い本文は上限で切る", async () => {
    const fetchFn = vi.fn(async () =>
      page(`<main>募集要項 ${"あ".repeat(MAX_TEXT_LENGTH * 2)}</main>`),
    );
    const result = await fetchJobDescription("https://example.com/", fetchFn);
    expect(result.ok && result.text.length).toBe(MAX_TEXT_LENGTH);
  });

  it.each([
    [
      "JavaScript で作るページ（本文がない）",
      () => page('<div id="root"></div><script src="app.js"></script>'),
      "too_short",
    ],
    ["404", () => new Response("not found", { status: 404 }), "http_error"],
    [
      "PDF",
      () => new Response("%PDF", { headers: { "content-type": "application/pdf" } }),
      "not_html",
    ],
  ] as const)("%s は読み取れない", async (_name, make, reason) => {
    const result = await fetchJobDescription(
      "https://example.com/",
      vi.fn(async () => make()),
    );
    expect(result).toEqual({ ok: false, reason });
  });

  it("通信エラー・時間切れは network", async () => {
    const fetchFn = vi.fn(async () => {
      throw new Error("timeout");
    });
    expect(await fetchJobDescription("https://example.com/", fetchFn)).toEqual({
      ok: false,
      reason: "network",
    });
  });

  it("社内向けの URL には取りに行かない", async () => {
    const fetchFn = vi.fn();
    expect(await fetchJobDescription("http://192.168.0.1/", fetchFn)).toEqual({
      ok: false,
      reason: "blocked_url",
    });
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
