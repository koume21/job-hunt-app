import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// 画面はログインユーザーごとに中身が変わるため、今は incremental cache（ISR 用のキャッシュ）を使わない。
// 必要になったら R2 の incremental cache を足す（https://opennext.js.org/cloudflare/caching）。
export default defineCloudflareConfig({});
