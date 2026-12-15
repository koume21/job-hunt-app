import express from "express";
import { sql } from "@job-hunt/db";
import { COMPANY_STATUSES } from "@job-hunt/shared";
import "./locals";
import { errorHandler, notFound, sendError } from "./errors";
import { checkOrigin } from "./middleware/auth";
import { attachDb } from "./middleware/db";
import { companiesRouter } from "./routes/companies";
import { documentsRouter } from "./routes/documents";
import { emailsRouter } from "./routes/emails";
import { homeRouter } from "./routes/home";
import { meRouter } from "./routes/me";
import { schedulesRouter } from "./routes/schedules";

export const app = express();
app.disable("x-powered-by");
app.use(express.json());
app.use(checkOrigin);
app.use(attachDb);

/** 死活確認。DB に接続できるかも確かめる（ログイン不要） */
app.get("/api/health", async (_req, res) => {
  try {
    await res.locals.db.execute(sql`select 1`);
    res.json({ ok: true, db: "ok" });
  } catch (err) {
    console.error("health: DB に接続できません", err);
    sendError(res, 503, "db_unavailable", "DB に接続できません");
  }
});

app.get("/api/statuses", (_req, res) => {
  res.json(COMPANY_STATUSES);
});

app.use(meRouter);
app.use(emailsRouter);
app.use(companiesRouter);
app.use(schedulesRouter);
app.use(documentsRouter);
app.use(homeRouter);

app.use(notFound);
app.use(errorHandler);
