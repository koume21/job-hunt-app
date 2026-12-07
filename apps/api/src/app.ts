import express from "express";
import { COMPANY_STATUSES } from "@job-hunt/shared";
import { sql } from "@job-hunt/db";
import { withDb } from "./db";
import { errorHandler, notFound, sendError } from "./errors";

export const app = express();
app.disable("x-powered-by");
app.use(express.json());

/** 死活確認。DB に接続できるかも確かめる（ログイン不要） */
app.get("/api/health", async (_req, res) => {
  try {
    await withDb((db) => db.execute(sql`select 1`));
    res.json({ ok: true, db: "ok" });
  } catch (err) {
    console.error("health: DB に接続できません", err);
    sendError(res, 503, "db_unavailable", "DB に接続できません");
  }
});

app.get("/api/statuses", (_req, res) => {
  res.json(COMPANY_STATUSES);
});

app.use(notFound);
app.use(errorHandler);
