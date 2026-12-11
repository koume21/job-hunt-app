import { httpServerHandler } from "cloudflare:node";
import { createDb } from "@job-hunt/db";
import { app } from "./app";
import { syncAllUsersEmails } from "./gmail/sync-users";

// Express を Workers で動かす（nodejs_compat の node:http 互換）
app.listen(8787);

const server = httpServerHandler({ port: 8787 });

export default {
  fetch: server.fetch,
  /**
   * Cron Triggers（wrangler.jsonc の triggers.crons。1 時間ごと）。
   * ローカルでは `pnpm dev:api` のあと `curl "http://localhost:8787/cdn-cgi/handler/scheduled"` で試せる。
   */
  async scheduled(_controller, env) {
    await syncAllUsersEmails(createDb(env.HYPERDRIVE.connectionString));
  },
} satisfies ExportedHandler<Env>;
