import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export * from "./schema";
export { schema };
// クエリで使う drizzle-orm の関数（各アプリが drizzle-orm を直接入れなくて済むように）
export {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";
export type { SQL } from "drizzle-orm";

/**
 * Drizzle のクライアントを作る。リクエストごとに 1 回呼ぶ。
 *
 * - Workers では接続をリクエストをまたいで使い回せないため、グローバルに置かない
 * - 接続はリクエストが終わると Workers が閉じる。自分で閉じない
 *   （Workers の pg は、クエリの途中で閉じると "This socket has been closed" のエラーを出すため。
 *   OpenNext の例にある maxUses: 1 で試したところ、Auth.js 側でこのエラーが出た）
 * - 本番は Hyperdrive 側で接続をプールしているので、毎回つないでも速い
 * - 作るだけでは接続しない。最初のクエリのときにつなぐ
 */
export function createDb(connectionString: string) {
  const pool = new Pool({ connectionString });
  return drizzle({ client: pool, schema });
}

export type Db = ReturnType<typeof createDb>;
