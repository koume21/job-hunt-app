import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import * as schema from "./schema";

export * from "./schema";
export { schema };
// クエリで使う drizzle-orm の関数（各アプリが drizzle-orm を直接入れなくて済むように）
export { and, asc, desc, eq, sql } from "drizzle-orm";

/**
 * DB に接続して Drizzle のクライアントを返す。使い終わったら end() で接続を閉じる。
 *
 * Workers では接続をリクエストをまたいで使い回せないため、リクエストごとに 1 本つなぐ。
 * 本番は Hyperdrive の connectionString を渡す（Hyperdrive 側で接続をプールするので、毎回つないでも速い）。
 */
export async function connectDb(connectionString: string) {
  const client = new Client({ connectionString });
  await client.connect();
  return {
    db: drizzle(client, { schema }),
    end: () => client.end(),
  };
}

export type Db = Awaited<ReturnType<typeof connectDb>>["db"];
