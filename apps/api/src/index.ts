import { httpServerHandler } from "cloudflare:node";
import { app } from "./app";

// Express を Workers で動かす（nodejs_compat の node:http 互換）
app.listen(8787);

export default httpServerHandler({ port: 8787 });
