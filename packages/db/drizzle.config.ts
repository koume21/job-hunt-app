import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// DATABASE_URL が未設定なら、リポジトリ直下の .env から読む（ローカル開発用）
const rootEnv = new URL("../../.env", import.meta.url);
if (!process.env.DATABASE_URL && existsSync(rootEnv)) {
  process.loadEnvFile(rootEnv);
}
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL が未設定です。`cp .env.example .env` してください。");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
  dbCredentials: { url: process.env.DATABASE_URL },
  strict: true,
  verbose: true,
});
