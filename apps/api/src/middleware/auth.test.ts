import { describe, expect, it } from "vitest";
import { isSameOrigin, parseCookies } from "./auth";

describe("isSameOrigin（CSRF 対策の Origin チェック）", () => {
  it("Origin のホストが Host と同じなら通す", () => {
    expect(
      isSameOrigin(
        "https://job-hunt-web.shiba-lab-app.workers.dev",
        "job-hunt-web.shiba-lab-app.workers.dev",
      ),
    ).toBe(true);
    expect(isSameOrigin("http://localhost:3000", "localhost:3000")).toBe(true);
  });

  it("別のサイト・ポート違い・Origin なし・null・壊れた値は通さない", () => {
    const host = "job-hunt-web.shiba-lab-app.workers.dev";
    expect(isSameOrigin("https://evil.example.com", host)).toBe(false);
    // workers.dev の別の Worker（他人のアプリ）からも通さない
    expect(isSameOrigin("https://evil.shiba-lab-app.workers.dev", host)).toBe(false);
    expect(isSameOrigin("http://localhost:3001", "localhost:3000")).toBe(false);
    expect(isSameOrigin(undefined, host)).toBe(false);
    expect(isSameOrigin("null", host)).toBe(false);
    expect(isSameOrigin("https://ok.example.com", undefined)).toBe(false);
  });
});

describe("parseCookies", () => {
  it("Cookie ヘッダーから名前と値を取り出す", () => {
    const cookies = parseCookies(
      "authjs.csrf-token=abc; __Secure-authjs.session-token=6f1c-uuid; theme=dark",
    );
    expect(cookies.get("__Secure-authjs.session-token")).toBe("6f1c-uuid");
    expect(cookies.get("theme")).toBe("dark");
  });

  it("URL エンコードされた値を戻す。値に = が入っていても切らない", () => {
    const cookies = parseCookies("a=x%3Dy; b=c=d");
    expect(cookies.get("a")).toBe("x=y");
    expect(cookies.get("b")).toBe("c=d");
  });

  it("同じ名前が複数あるときは最初の値を使う。ヘッダーがなくても落ちない", () => {
    expect(parseCookies("a=1; a=2").get("a")).toBe("1");
    expect(parseCookies(undefined).size).toBe(0);
    expect(parseCookies("broken; =x; ok=1").get("ok")).toBe("1");
  });
});
