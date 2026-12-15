import { describe, expect, it, vi } from "vitest";
import { GOOGLE_REVOKE_ENDPOINT, revokeGoogleToken } from "./token";

function reply(status: number, body: unknown = {}) {
  return new Response(JSON.stringify(body), { status });
}

describe("revokeGoogleToken", () => {
  it("トークンをフォームで送り、成功なら true", async () => {
    const fetchFn = vi.fn(async () => reply(200));
    await expect(revokeGoogleToken("rt-1", fetchFn)).resolves.toBe(true);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(GOOGLE_REVOKE_ENDPOINT);
    expect(String(init.body)).toBe("token=rt-1");
  });

  it("すでに無効なトークンも成功とみなす", async () => {
    const fetchFn = vi.fn(async () => reply(400, { error: "invalid_token" }));
    await expect(revokeGoogleToken("rt-1", fetchFn)).resolves.toBe(true);
  });

  it("ほかのエラー・通信エラーは false（例外にしない）", async () => {
    await expect(
      revokeGoogleToken(
        "rt-1",
        vi.fn(async () => reply(503)),
      ),
    ).resolves.toBe(false);
    await expect(
      revokeGoogleToken(
        "rt-1",
        vi.fn(async () => {
          throw new Error("down");
        }),
      ),
    ).resolves.toBe(false);
  });
});
