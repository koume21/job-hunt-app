// apps/api・packages/* の ESLint 設定（apps/web は Next.js 用の apps/web/eslint.config.mjs を使う）
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "**/node_modules/**",
    "**/dist/**",
    "**/.wrangler/**",
    "apps/web/**",
    // wrangler types・drizzle-kit が生成するファイル
    "**/worker-configuration.d.ts",
    "packages/db/migrations/**",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { globals: globals.node },
    rules: {
      // _ で始まる引数・変数は「使わない」と分かって置いているものとして許す
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  // Prettier と重なる書式のルールを切る（必ず最後に置く）
  prettier,
]);
