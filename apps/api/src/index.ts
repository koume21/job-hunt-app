import { httpServerHandler } from "cloudflare:node";
import express from "express";
import { COMPANY_STATUSES } from "@job-hunt/shared";

const app = express();
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/statuses", (_req, res) => {
  res.json(COMPANY_STATUSES);
});

app.listen(8787);

export default httpServerHandler({ port: 8787 });
