import { describe, expect, it, vi } from "vitest";
import { decryptFromText, encryptToText, importEncryptionKey } from "@job-hunt/shared";
import {
  CALENDAR_EVENTS_SCOPE,
  GMAIL_READONLY_SCOPE,
  GOOGLE_TOKEN_ENDPOINT,
  GoogleReauthRequiredError,
  GoogleTokenRefreshError,
  getFreshAccessToken,
  grantedGoogleScopes,
  type StoredGoogleTokens,
} from "./token";

const KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const client = { clientId: "client-id", clientSecret: "client-secret" };
const NOW = Date.UTC(2026, 11, 7, 10, 0, 0); // 2026-12-07 10:00 UTC
const NOW_SEC = NOW / 1000;
const SCOPE = `openid email ${GMAIL_READONLY_SCOPE} ${CALENDAR_EVENTS_SCOPE}`;

async function stored(
  overrides: Partial<{ access: string | null; refresh: string | null }> & {
    expiresAt: number | null;
  },
): Promise<{ key: CryptoKey; tokens: StoredGoogleTokens }> {
  const key = await importEncryptionKey(KEY);
  const access = overrides.access === undefined ? "old-access" : overrides.access;
  const refresh = overrides.refresh === undefined ? "the-refresh" : overrides.refresh;
  return {
    key,
    tokens: {
      accessToken: access === null ? null : await encryptToText(key, access),
      refreshToken: refresh === null ? null : await encryptToText(key, refresh),
      expiresAt: overrides.expiresAt,
      scope: SCOPE,
    },
  };
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("getFreshAccessToken", () => {
  it("期限内なら Google に問い合わせず、復号したトークンを返す", async () => {
    const { key, tokens } = await stored({ expiresAt: NOW_SEC + 30 * 60 });
    const fetchFn = vi.fn<typeof fetch>();
    const result = await getFreshAccessToken({ tokens, key, client, now: NOW, fetchFn });
    expect(result).toEqual({ accessToken: "old-access", refreshed: false });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("期限切れなら、リフレッシュトークンで更新して暗号化した値を返す", async () => {
    const { key, tokens } = await stored({ expiresAt: NOW_SEC - 10 });
    const fetchFn = vi.fn<typeof fetch>(async () =>
      jsonResponse(200, { access_token: "new-access", expires_in: 3599, scope: SCOPE }),
    );

    const result = await getFreshAccessToken({ tokens, key, client, now: NOW, fetchFn });

    expect(result.accessToken).toBe("new-access");
    expect(result.refreshed).toBe(true);
    if (!result.refreshed) throw new Error("unreachable");
    expect(result.update.expiresAt).toBe(NOW_SEC + 3599);
    expect(result.update.scope).toBe(SCOPE);
    // DB に保存する値は暗号化されている
    expect(result.update.accessToken).not.toContain("new-access");
    await expect(decryptFromText(key, result.update.accessToken)).resolves.toBe("new-access");

    // Google には復号したリフレッシュトークンとクライアント情報を送る
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(GOOGLE_TOKEN_ENDPOINT);
    const sent = new URLSearchParams(String(init?.body));
    expect(Object.fromEntries(sent)).toEqual({
      grant_type: "refresh_token",
      refresh_token: "the-refresh",
      client_id: "client-id",
      client_secret: "client-secret",
    });
  });

  it("期限の 60 秒前を切っていたら、まだ切れていなくても更新する", async () => {
    const { key, tokens } = await stored({ expiresAt: NOW_SEC + 30 });
    const fetchFn = vi.fn<typeof fetch>(async () =>
      jsonResponse(200, { access_token: "new-access", expires_in: 3599 }),
    );
    const result = await getFreshAccessToken({ tokens, key, client, now: NOW, fetchFn });
    expect(result.refreshed).toBe(true);
  });

  it("有効期限が不明・アクセストークンがないときも更新する", async () => {
    for (const s of [{ expiresAt: null }, { expiresAt: NOW_SEC + 3600, access: null }]) {
      const { key, tokens } = await stored(s);
      const fetchFn = vi.fn<typeof fetch>(async () =>
        jsonResponse(200, { access_token: "new-access", expires_in: 3599 }),
      );
      const result = await getFreshAccessToken({ tokens, key, client, now: NOW, fetchFn });
      expect(result.refreshed).toBe(true);
    }
  });

  it("応答に scope がなければ、保存済みの scope を引き継ぐ", async () => {
    const { key, tokens } = await stored({ expiresAt: NOW_SEC - 10 });
    const fetchFn = vi.fn<typeof fetch>(async () =>
      jsonResponse(200, { access_token: "new-access", expires_in: 3599 }),
    );
    const result = await getFreshAccessToken({ tokens, key, client, now: NOW, fetchFn });
    if (!result.refreshed) throw new Error("unreachable");
    expect(result.update.scope).toBe(SCOPE);
  });

  it("リフレッシュトークンがなければ、再連携が必要（GoogleReauthRequiredError）", async () => {
    const { key, tokens } = await stored({ expiresAt: NOW_SEC - 10, refresh: null });
    const fetchFn = vi.fn<typeof fetch>();
    await expect(getFreshAccessToken({ tokens, key, client, now: NOW, fetchFn })).rejects.toThrow(
      GoogleReauthRequiredError,
    );
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("invalid_grant（取り消し・期限切れ）なら、再連携が必要", async () => {
    const { key, tokens } = await stored({ expiresAt: NOW_SEC - 10 });
    const fetchFn = vi.fn<typeof fetch>(async () =>
      jsonResponse(400, {
        error: "invalid_grant",
        error_description: "Token has been expired or revoked.",
      }),
    );
    await expect(getFreshAccessToken({ tokens, key, client, now: NOW, fetchFn })).rejects.toThrow(
      GoogleReauthRequiredError,
    );
  });

  it("Google の 5xx・通信エラー・おかしな応答は一時的な失敗（GoogleTokenRefreshError）", async () => {
    const { key, tokens } = await stored({ expiresAt: NOW_SEC - 10 });
    const cases: Array<typeof fetch> = [
      async () => jsonResponse(503, { error: "backend_error" }),
      async () => new Response("<html>error</html>", { status: 500 }),
      async () => {
        throw new TypeError("network down");
      },
      async () => jsonResponse(200, { token_type: "Bearer" }),
      async () => jsonResponse(400, { error: "invalid_client" }),
    ];
    for (const fetchFn of cases) {
      await expect(getFreshAccessToken({ tokens, key, client, now: NOW, fetchFn })).rejects.toThrow(
        GoogleTokenRefreshError,
      );
    }
  });
});

describe("grantedGoogleScopes", () => {
  it("Gmail 読み取り・カレンダーの予定作成が許可されているかを返す", () => {
    expect(grantedGoogleScopes(SCOPE)).toEqual({ gmail: true, calendar: true });
    // Google の同意画面では、ユーザーが権限ごとにチェックを外せる
    expect(grantedGoogleScopes(`openid email ${GMAIL_READONLY_SCOPE}`)).toEqual({
      gmail: true,
      calendar: false,
    });
    expect(grantedGoogleScopes(null)).toEqual({ gmail: false, calendar: false });
  });
});
