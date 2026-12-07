import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export * from "./schema";
export { schema };
// クエリで使う drizzle-orm の関数（各アプリが drizzle-orm を直接入れなくて済むように）
export { and, asc, desc, eq, gt, isNull, sql } from "drizzle-orm";

/**
 * Drizzle のクライアントを作る。リクエストごとに 1 回呼ぶ。
 *
 * - Workers では接続をリクエストをまたいで使い回せないため、グローバルに置かない
 * - maxUses: 1 で、使い終わった接続はすぐ閉じる（閉じ忘れが起きない）。
 *   本番は Hyperdrive 側で接続をプールしているので、毎回つないでも速い
 * - 作るだけでは接続しない。最初のクエリのときにつなぐ
 *
 * 参考：https://opennext.js.org/cloudflare/howtos/db
 */
export function createDb(connectionString: string) {
  const pool = new Pool({ connectionString, maxUses: 1 });
  return drizzle({ client: pool, schema });
}

export type Db = ReturnType<typeof createDb>;
