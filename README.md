# job-hunt-app

Notion をデータベースとして、就活の選考状況を一括管理するアプリ。

## 構成

| パス | 内容 |
| --- | --- |
| `apps/web` | フロントエンド（Next.js 16 / React 19 / Tailwind CSS 4） |
| `apps/api` | API（Express 5 on Cloudflare Workers / Wrangler） |
| `packages/shared` | web・api で共有する型・定数（`@job-hunt/shared`） |

## セットアップ

```bash
pnpm install
cp apps/api/.dev.vars.example apps/api/.dev.vars  # Notion のトークン等を設定
```

## コマンド

```bash
pnpm dev          # web と api を同時起動
pnpm dev:web      # http://localhost:3000
pnpm dev:api      # http://localhost:8787
pnpm typecheck
pnpm lint
pnpm build
```

`apps/api/wrangler.jsonc` を変更したら `pnpm --filter @job-hunt/api cf-typegen` で型を再生成する。
