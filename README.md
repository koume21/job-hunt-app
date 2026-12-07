# job-hunt-app

就職活動の手間や忘れを防ぐアプリ。Gmail から就活メールを集め、締切・選考日を見つけて Google カレンダーに登録し、企業ごとの状況と書類をまとめて管理する。

## 構成

| パス              | 内容                                                     |
| ----------------- | -------------------------------------------------------- |
| `apps/web`        | フロントエンド（Next.js 16 / React 19 / Tailwind CSS 4） |
| `apps/api`        | API（Express 5 on Cloudflare Workers / Wrangler）        |
| `packages/shared` | web・api で共有する型・定数（`@job-hunt/shared`）        |

## セットアップ

```bash
pnpm install
cp apps/api/.dev.vars.example apps/api/.dev.vars  # Google・AI API のキー等を設定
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

## ローカル DB（Docker）

開発用の PostgreSQL を Docker で起動する（本番は Neon など外部の PostgreSQL）。Docker Desktop などが必要。

```bash
cp .env.example .env  # 必要ならユーザー名・ポートなどを変更
pnpm db:up            # 起動（準備ができるまで待つ）
pnpm db:psql          # psql で接続
pnpm db:down          # 停止（データは残る）
pnpm db:reset         # データを消して作り直す
```

接続文字列：`postgresql://job_hunt:job_hunt@localhost:5432/job_hunt`

## マイグレーション（Drizzle）

テーブル定義は `packages/db/src/schema.ts`（docs/06-database.md に対応）。マイグレーションの SQL は `packages/db/migrations/` に生成される。

```bash
pnpm db:migrate    # 未適用のマイグレーションを DB に反映（初回はこれで全テーブルができる）
pnpm db:generate   # schema.ts を変えたら、差分のマイグレーション SQL を生成（--name で名前を付けられる）
pnpm db:studio     # ブラウザで DB の中身を見る
```

接続先は `DATABASE_URL`（未設定ならリポジトリ直下の `.env`）。

## CI

`.github/workflows/ci.yml` で、PR と main への push のたびに Lint・型チェック・テスト・ビルドを実行する。

`apps/api/wrangler.jsonc` を変更したら `pnpm --filter @job-hunt/api cf-typegen` で型を再生成する。
