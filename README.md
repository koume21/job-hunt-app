# job-hunt-app

就職活動の手間や忘れを防ぐアプリ。Gmail から就活メールを集め、締切・選考日を見つけて Google カレンダーに登録し、企業ごとの状況と書類をまとめて管理する。

## 構成

| パス              | 内容                                                                                   |
| ----------------- | -------------------------------------------------------------------------------------- |
| `apps/web`        | フロントエンド（Next.js 16 / React 19 / Tailwind CSS 4）。OpenNext で Workers に載せる |
| `apps/api`        | API（Express 5 on Cloudflare Workers）                                                 |
| `packages/db`     | DB のテーブル定義・マイグレーション・接続（Drizzle、`@job-hunt/db`）                   |
| `packages/shared` | web・api で共有する型・定数（`@job-hunt/shared`）                                      |

### リクエストの流れ

ブラウザが開くのは web（`job-hunt-web`）だけ。`/api/*` は web から **Service Binding** で api（`job-hunt-api`）に渡す。

```
ブラウザ ──▶ job-hunt-web（Next.js）
              ├─ /api/auth/*  → Auth.js（web 内。F2 で追加）
              └─ /api/*       → Service Binding → job-hunt-api（Express）→ Hyperdrive → PostgreSQL
```

- Next.js と API が同じドメインになるので、Auth.js の Cookie をそのまま共有でき、CORS も要らない
- api は workers.dev に公開しない（web からしか呼ばれない）

## 開発用と本番用の環境

|          | 開発用（ローカル）                     | 本番                                        |
| -------- | -------------------------------------- | ------------------------------------------- |
| web・api | `pnpm dev`（next dev ＋ wrangler dev） | Cloudflare Workers                          |
| DB       | Docker の PostgreSQL                   | Supabase（Hyperdrive 経由）                 |
| 秘密情報 | `apps/api/.dev.vars`                   | Cloudflare Secrets（`wrangler secret put`） |
| デプロイ | なし                                   | main への push で GitHub Actions が実行     |

## セットアップ

```bash
pnpm install
cp .env.example .env                              # ローカル DB の設定
cp apps/api/.dev.vars.example apps/api/.dev.vars  # Google・AI API のキー等（F2 以降で使う）
pnpm db:up                                        # DB を起動
pnpm db:migrate                                   # テーブルを作る
```

## コマンド

```bash
pnpm dev           # web と api を同時起動（http://localhost:3000 を開く。/api/* も 3000 番から呼べる）
pnpm dev:web       # web だけ（http://localhost:3000）
pnpm dev:api       # api だけ（http://localhost:8787）
pnpm preview       # 本番と同じ形（OpenNext でビルドした web ＋ api の Worker）をローカルで起動
pnpm format        # Prettier で整形（pnpm format:check で確認だけ）
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

`wrangler.jsonc` を変更したら、型を再生成する：`pnpm --filter @job-hunt/api cf-typegen`・`pnpm --filter @job-hunt/web cf-typegen`

## ローカル DB（Docker）

開発用の PostgreSQL を Docker で起動する（本番は Supabase）。Docker Desktop などが必要。

```bash
pnpm db:up            # 起動（準備ができるまで待つ）
pnpm db:psql          # psql で接続
pnpm db:down          # 停止（データは残る）
pnpm db:reset         # データを消して作り直す
```

接続文字列：`postgresql://job_hunt:job_hunt@localhost:5432/job_hunt`

api（wrangler dev）は `apps/api/wrangler.jsonc` の `localConnectionString` でこの DB につなぐ。`.env` でユーザー名やポートを変えたときは、環境変数 `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` に接続文字列を入れて上書きする。

## マイグレーション（Drizzle）

テーブル定義は `packages/db/src/schema.ts`（docs/06-database.md に対応）。マイグレーションの SQL は `packages/db/migrations/` に生成される。

```bash
pnpm db:migrate    # 未適用のマイグレーションを DB に反映（初回はこれで全テーブルができる）
pnpm db:generate   # schema.ts を変えたら、差分のマイグレーション SQL を生成（--name で名前を付けられる）
pnpm db:studio     # ブラウザで DB の中身を見る
```

接続先は `DATABASE_URL`（未設定ならリポジトリ直下の `.env`）。本番のマイグレーションはデプロイのときに GitHub Actions が実行する。

## CI・デプロイ

`.github/workflows/ci.yml`

- PR と main への push のたびに、フォーマット・Lint・型チェック・テスト・ビルドを確認する
- main への push では、続けて本番へデプロイする：DB マイグレーション → api → web の順（web が api への Service Binding を持つので api が先）

## 本番の準備（最初の 1 回）

1. **Supabase**：プロジェクトを作り、接続文字列を控える（Connect → Session pooler。Hyperdrive とマイグレーションの両方で使う）
2. **Cloudflare にログイン**：`pnpm --filter @job-hunt/api exec wrangler login`
3. **Hyperdrive を作る**：

   ```bash
   pnpm --filter @job-hunt/api exec wrangler hyperdrive create job-hunt-db --connection-string="<Supabase の接続文字列>"
   ```

   表示された ID を `apps/api/wrangler.jsonc` の `hyperdrive[0].id` に書いてコミットする

4. **GitHub の Secrets**：リポジトリの Settings → Environments に `production` を作り、次を登録する
   - `CLOUDFLARE_API_TOKEN`：Cloudflare の API トークン（テンプレート「Edit Cloudflare Workers」＋ Hyperdrive の編集権限）
   - `CLOUDFLARE_ACCOUNT_ID`：Cloudflare のアカウント ID
   - `DATABASE_URL`：Supabase の接続文字列（マイグレーション用）
5. main に push（PR をマージ）すると、デプロイが走る。`https://job-hunt-web.<アカウントのサブドメイン>.workers.dev/` で空ページ、`/api/health` で `{"ok":true,"db":"ok"}` が返れば F1 完了

### Cloudflare Secrets（F2 以降）

Google のクライアントシークレット・AI API キー・暗号化の鍵は、コードや wrangler.jsonc に書かず Cloudflare Secrets に入れる。

```bash
cd apps/api
pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET   # 値は対話で入力する
```

ローカルでは同じ名前で `apps/api/.dev.vars` に書く（Git には入らない）。

> Supabase の無料プランは、1 週間アクセスがないとプロジェクトが一時停止する。止まったらダッシュボードから再開する。
