import { env } from "cloudflare:workers";
import { connectDb, type Db } from "@job-hunt/db";

/**
 * Hyperdrive 経由で DB につなぎ、fn が終わったら接続を閉じる。
 * ローカル（wrangler dev）では wrangler.jsonc の localConnectionString に向く。
 */
export async function withDb<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  const { db, end } = await connectDb(env.HYPERDRIVE.connectionString);
  try {
    return await fn(db);
  } finally {
    await end();
  }
}
