import type { Db } from "@job-hunt/db";

// res.locals に載せる値の型（Express の型を広げる）
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Locals {
      /** リクエストごとの DB クライアント（middleware/db.ts） */
      db: Db;
      /** ログイン中のユーザー ID（middleware/auth.ts の requireAuth を通ったあとだけ入る） */
      userId: string;
    }
  }
}

export {};
