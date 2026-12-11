import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  transpilePackages: ["@job-hunt/shared", "@job-hunt/db"],
  // cacheComponents（と、それが前提の partialPrefetching）は使わない。
  // Cloudflare Workers の setTimeout の実装では Cache Components が正しく動かず、ページの表示が止まるため。
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

// next dev でも Cloudflare のバインディング（API など）を使えるようにする。
// API のバインディングは、別に起動している `wrangler dev`（apps/api）につながる。
initOpenNextCloudflareForDev();
