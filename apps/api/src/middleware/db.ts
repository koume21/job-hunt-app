import { env } from "cloudflare:workers";
import type { RequestHandler } from "express";
import { createDb } from "@job-hunt/db";

/**
 * リクエストごとに DB クライアントを作って res.locals.db に置く。
 * 作るだけでは接続しないので、DB を使わない API でもコストはかからない。
 * ローカル（wrangler dev）では wrangler.jsonc の localConnectionString に向く。
 */
export const attachDb: RequestHandler = (_req, res, next) => {
  res.locals.db = createDb(env.HYPERDRIVE.connectionString);
  next();
};
