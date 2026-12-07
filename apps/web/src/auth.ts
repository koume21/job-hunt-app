// Auth.js（Google ログイン・DB セッション）の設定（docs/07-api.md「認証・認可」）
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { accounts, and, createDb, eq, sessions, users } from "@job-hunt/db";
import { importEncryptionKey } from "@job-hunt/shared";
import { encryptAccountTokens } from "./lib/google-tokens";

/**
 * ログイン時に求める権限。Gmail の読み取りとカレンダーの予定作成も、ログインと同時に許可してもらう。
 * calendar.events は「予定の読み書き」だけで、カレンダー自体の削除などはできない。
 */
const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/calendar.events",
].join(" ");

/** セッションの有効期間（30 日）。期限内に使えば延びる */
const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

// 設定は関数で渡し、リクエストごとに作る。
// Workers では DB 接続・秘密の値（Cloudflare Secrets）をリクエストの中でしか取り出せないため。
export const { handlers, auth, signIn, signOut } = NextAuth(async () => {
  const { env } = await getCloudflareContext({ async: true });
  const db = createDb(env.HYPERDRIVE.connectionString);
  const key = await importEncryptionKey(env.ENCRYPTION_KEY);
  const adapter = DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    // アダプターの型は session_token が主キーであることを求めるが、このアプリの sessions は
    // id が主キーで session_token は unique（docs/06-database.md）。アダプターは session_token で
    // 検索・更新・削除するだけなので、unique なら同じように動く。型だけ合わせる
    sessionsTable: sessions as never,
  });

  return {
    adapter: {
      ...adapter,
      // 初回ログイン：トークンを暗号化してから accounts に保存する
      linkAccount: async (account) => {
        await adapter.linkAccount!(await encryptAccountTokens(account, key));
      },
    },
    providers: [
      Google({
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        authorization: {
          params: {
            scope: GOOGLE_SCOPES,
            // リフレッシュトークンをもらう（ログインしていない間もメールを取得するため）
            access_type: "offline",
            // 毎回同意画面を出す。出さないと 2 回目以降はリフレッシュトークンがもらえない
            prompt: "consent",
          },
        },
      }),
    ],
    session: { strategy: "database", maxAge: SESSION_MAX_AGE },
    secret: env.AUTH_SECRET,
    // Workers の前段（Cloudflare）が Host を決めるので、Host ヘッダーを信頼してよい
    trustHost: true,
    pages: { signIn: "/login", error: "/login" },
    events: {
      // 2 回目以降のログイン：Auth.js は accounts を更新しないので、新しいトークンで上書きする。
      // （権限を付け直した・リフレッシュトークンが失効していた、などに対応するため）
      signIn: async ({ account, isNewUser }) => {
        if (!account || isNewUser || account.provider !== "google") return;
        const encrypted = await encryptAccountTokens(account, key);
        await db
          .update(accounts)
          .set({
            access_token: encrypted.access_token ?? null,
            expires_at: encrypted.expires_at ?? null,
            scope: encrypted.scope ?? null,
            token_type: encrypted.token_type ?? null,
            // リフレッシュトークンが返ってこなかったときは、今のものを残す
            ...(encrypted.refresh_token ? { refresh_token: encrypted.refresh_token } : {}),
          })
          .where(
            and(
              eq(accounts.provider, account.provider),
              eq(accounts.providerAccountId, account.providerAccountId),
            ),
          );
      },
    },
  };
});
