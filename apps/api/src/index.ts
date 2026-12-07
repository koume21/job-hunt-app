import { httpServerHandler } from "cloudflare:node";
import express from "express";
import { APPLICATION_STATUSES } from "@job-hunt/shared";

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/statuses", (_req, res) => {
  res.json(APPLICATION_STATUSES);
});

app.listen(8787);

export default httpServerHandler({ port: 8787 });
