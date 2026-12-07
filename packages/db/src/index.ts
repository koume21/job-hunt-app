import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

export * from "./schema";
export { schema };

/**
 * DB クライアントを作る。
 * Workers では接続をリクエストをまたいで使い回せないため、リクエストごとに作る
 * （本番は Hyperdrive の connectionString を渡す）。
 */
export function createDb(connectionString: string) {
  return drizzle({ connection: { connectionString }, schema });
}

export type Db = ReturnType<typeof createDb>;
