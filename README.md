<div align="center">

# 🎓 job-hunt-app

### 就活の「手間」と「うっかり忘れ」をなくす、就活状況の一括管理アプリ

Gmail に届く就活メールを集めて、**締切・選考日を AI が自動で見つけ**、確認したものを **Google カレンダーへ登録**。<br />
エントリーした企業の選考状況・募集要項・履歴書の文章まで、就活に関することを 1 か所にまとめます。

[![CI](https://github.com/koume21/job-hunt-app/actions/workflows/ci.yml/badge.svg)](https://github.com/koume21/job-hunt-app/actions/workflows/ci.yml)
![Status](https://img.shields.io/badge/status-F1%20完了%20%2F%20開発中-orange)
[![Live](https://img.shields.io/badge/demo-workers.dev-F38020?logo=cloudflare&logoColor=white)](https://job-hunt-web.shiba-lab-app.workers.dev)

![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?logo=postgresql&logoColor=white)
![Drizzle](https://img.shields.io/badge/Drizzle_ORM-C5F74F?logo=drizzle&logoColor=black)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-F38020?logo=cloudflareworkers&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?logo=githubactions&logoColor=white)

</div>

---

## 📖 目次

- [💡 なぜ作ったか](#-なぜ作ったか)
- [✨ 主な機能](#-主な機能)
- [🏗️ アーキテクチャ](#️-アーキテクチャ)
- [🧰 技術スタックと選定理由](#-技術スタックと選定理由)
- [🔐 セキュリティとプライバシー](#-セキュリティとプライバシー)
- [🗺️ ロードマップ](#️-ロードマップ)
- [📚 設計ドキュメント](#-設計ドキュメント)
- [🛠️ 運用](#️-運用)
- [🚀 開発の始め方](#-開発の始め方)

---

## 💡 なぜ作ったか

> **価値提案：就職活動の手間や忘れを防ぐ**

自分の就活で困ったことが出発点です。

| 😣 困っていたこと                                                        | ✅ このアプリでの解決                                    |
| ------------------------------------------------------------------------ | -------------------------------------------------------- |
| 企業の情報や書類を PC のフォルダーや Notion にばらばらにまとめていて不便 | 企業・選考状況・募集要項・書類を 1 つのアプリに集約      |
| エントリーしても、締切や選考のタイミングを見落としそうになる             | メールから締切・選考日を AI が抽出し、カレンダーで通知   |
| 企業ごとに書き方の違うメールを、1 通ずつ読んで予定を手入力していた       | 1 時間ごとに自動でメールを取得し、候補を「確認するだけ」 |

既存の就活管理アプリはスケジュールやメールの管理が中心です。このアプリは **メールを起点に、就活に関することを丸ごとサポート** することを目指しています。

**対象**：就職活動中の学生（PC・スマホのブラウザ／PWA でホーム画面に追加して使える）

---

## ✨ 主な機能

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>📬 就活メールの自動収集</h3>
      Gmail と連携し、1 時間ごとに新着メールを差分取得。AI が「就活メールか」「どの企業か」を判定して、受信箱型の一覧に企業ラベル付きで並べます。本文は暗号化して保存。
    </td>
    <td width="50%" valign="top">
      <h3>🤖 締切・選考日の AI 抽出</h3>
      企業ごとにばらばらなメール文面から、締切・面接・説明会の日時を AI が抽出。<b>「未確認の候補」</b>として提示し、ユーザーが確認してから登録するので誤登録を防げます。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📅 Google カレンダー連携</h3>
      候補を「登録」すると Google カレンダーに予定を追加。リマインドは普段使っているカレンダーの通知で届きます。修正・削除もカレンダーに反映。
    </td>
    <td width="50%" valign="top">
      <h3>🏢 企業・選考状況の管理</h3>
      エントリー／書類選考／適性検査／面接／内定 などの状況を企業ごとに管理。採用ページの URL を登録すると募集要項を取得して表示します（取れないときは手入力）。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📝 書類の保存と書き出し</h3>
      自己 PR・ガクチカ・志望動機などを項目ごとに保存（文字数カウント付き）。テキスト／Word 形式で PC に書き出せるほか、履歴書の PDF・Word もアップロードして保管できます。
    </td>
    <td width="50%" valign="top">
      <h3>🏠 「やること」中心のホーム</h3>
      今日・今週の締切と選考、まだ確認していない候補の件数、選考状況ごとの社数をひと目で。スマホは下部タブ、PC は左サイドバーで操作できます。
    </td>
  </tr>
</table>

### 締切がカレンダーに入るまで

```mermaid
flowchart LR
  A["📬 Gmail<br/>新着メール"] -->|1 時間ごと| B["🤖 AI で判定・抽出<br/>就活メール？ 企業名？ 日時？"]
  B --> C["🔒 本文を暗号化して保存<br/>候補は「未確認」に"]
  C --> D{"👀 ユーザーが確認"}
  D -->|登録| E["📅 Google カレンダー<br/>通知でリマインド"]
  D -->|修正| E
  D -->|削除| F["🗑️ 次回以降も<br/>同じ候補を出さない"]
```

---

## 🏗️ アーキテクチャ

インフラは **Cloudflare に集約**。画面・API・定期処理・ファイル保存・秘密情報の管理までを Cloudflare 内で完結させ、DB だけ Supabase（東京リージョン）の PostgreSQL を使います。

```mermaid
flowchart LR
  User(("👤 ユーザー<br/>PC・スマホ / PWA"))

  subgraph CF["☁️ Cloudflare"]
    Web["Next.js<br/>job-hunt-web<br/>画面 + Auth.js"]
    API["Express API<br/>job-hunt-api"]
    Cron["Cron Triggers<br/>1 時間ごと"]
    HD["Hyperdrive"]
    R2[("R2<br/>ファイル")]
    Sec[["Secrets<br/>暗号鍵・API キー"]]
  end

  PG[("PostgreSQL<br/>Supabase・東京")]
  Google["Google<br/>OAuth / Gmail / Calendar"]
  AI["外部 AI API<br/>Claude Haiku など"]

  User --> Web
  Web -->|"/api/* を<br/>Service Binding"| API
  Web -->|ログイン| Google
  API --> HD
  Cron --> HD
  HD --> PG
  API --> R2
  API -->|予定登録| Google
  Cron -->|メール取得| Google
  Cron -->|判定・抽出| AI
  API -.-> Sec
  Cron -.-> Sec
```

### 設計のポイント

- **ブラウザが開くのは Next.js だけ**：`/api/auth/*` は Next.js 内の Auth.js、それ以外の `/api/*` は **Service Binding** で Express の Worker へ渡します。同じドメインになるので Auth.js の Cookie をそのまま共有でき、**CORS が不要**。Express は workers.dev に公開しません。
- **認証は DB セッションを共有**：Auth.js が書いた Session テーブルを Express が Cookie の値で読み、ログイン中のユーザーを判別します。すべての読み書きを `user_id` で絞り、他人のデータは 404 にして存在も分からないようにしています。
- **怪しい所から先に検証**：「Express は Workers で動くのか」「DB に安定してつながるか」を F1 で最初に確かめ、Express 5 ＋ pg ＋ Hyperdrive で動作を確認済みです。

### モノレポ構成（pnpm workspaces）

```
job-hunt-app/
├── apps/
│   ├── web/          # Next.js 16 / React 19 / Tailwind CSS 4（OpenNext で Workers に載せる）
│   └── api/          # Express 5 on Cloudflare Workers（nodejs_compat）
├── packages/
│   ├── db/           # Drizzle のスキーマ・マイグレーション・接続（@job-hunt/db）
│   └── shared/       # web・api で共有する型・定数（@job-hunt/shared）
├── docs/             # 設計ドキュメント（企画〜開発フェーズ）
└── .github/workflows # CI ＋ 本番への自動デプロイ
```

---

## 🧰 技術スタックと選定理由

| 領域            | 技術                                               | なぜ選んだか                                                                            |
| --------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 言語            | **TypeScript**                                     | フロント・API・DB 定義まで型でつなぎ、バグを早く見つける                                |
| フロント        | **Next.js 16**（OpenNext で Workers）              | 画面と Auth.js を 1 つの Worker にまとめられる                                          |
| API             | **Express 5**（Cloudflare Workers）                | 慣れた書き方のまま Workers で動くことを F1 で確認                                       |
| DB              | **PostgreSQL**（Supabase・東京）＋ **Hyperdrive**  | 利用者が日本にいるため東京に置き、Workers からは Hyperdrive で速く安定して接続          |
| ORM             | **Drizzle**                                        | Workers で軽く動き、Auth.js の Drizzle アダプターがある                                 |
| 認証            | **Auth.js**（Google）                              | Google ログインと Gmail・カレンダーの許可を一度に取れる。トークン更新は自前で実装       |
| 締切抽出        | **外部 AI API**（Claude Haiku など安いモデル）     | 企業ごとに文面がばらばらでルールでは取りこぼす。アプリの一番の売りなので精度を優先      |
| 定期処理        | **Cloudflare Cron Triggers**                       | インフラ内で完結。ユーザーが増えたら Cloudflare Queues で分割する                       |
| ファイル保存    | **Cloudflare R2**                                  | データ取り出しの通信料がかからない                                                      |
| 暗号化          | **Web Crypto API**（AES-GCM）＋ Cloudflare Secrets | 追加ライブラリ不要。鍵を DB と別の場所に置ける                                          |
| Google API 連携 | **fetch で REST を直接呼ぶ**                       | 公式ライブラリ googleapis は Workers で動かない部分があり、使う機能も少ない             |
| PWA             | Next.js 標準の manifest ＋ 最小の Service Worker   | 要件は「ホーム画面に追加」だけなのでライブラリ不要                                      |
| CI/CD・品質     | **GitHub Actions**・Vitest・ESLint・Prettier       | PR ごとに検査し、main への push で DB マイグレーション → API → Web の順に本番へデプロイ |

---

## 🔐 セキュリティとプライバシー

メールという個人情報を扱うため、設計の段階から次を決めています。

- 🔒 **メール本文は AES-GCM で暗号化して保存**。鍵は DB とは別の Cloudflare Secrets に置く
- 🎯 **Google の権限は最小限**：Gmail の読み取り（`gmail.readonly`）とカレンダーの予定作成（`calendar.events`）だけ
- 🛡️ **CSRF 対策**：Cookie は `SameSite=Lax`・`HttpOnly`・`Secure`。書き込み系のリクエストは `Origin` ヘッダーを確認
- 🗑️ **いつでも連携解除・アカウント削除**：Google のトークンを無効にし、DB の関連データを消す（ファイル機能を入れたら R2 のファイルも消す）
- 💸 **AI の利用量に上限**：1 人 1 日 300 通・全員で 1 日 1,000 回まで。超えたらその日の取り込みを止める
- 📄 **プライバシーポリシーに明記**：締切抽出のためにメール本文を外部 AI に送ること

---

## 🗺️ ロードマップ

データの流れの順（ログイン → メール → 企業 → AI 抽出 → カレンダー）に積み上げ、**各フェーズの終わりに本番で動く状態** にしています。

| フェーズ | 内容                    | ゴール                            | 状態                                    |
| :------: | ----------------------- | --------------------------------- | --------------------------------------- |
|  **F1**  | 土台づくり              | 空のアプリが本番で動く            | ✅ 完了                                 |
|  **F2**  | ログイン・設定          | Google でログインできる           | ✅ 完了                                 |
|  **F3**  | メール取得・閲覧        | Gmail のメールがアプリで読める    | ✅ 完了                                 |
|  **F4**  | 企業・募集状況          | 企業を登録して募集要項が見られる  | ✅ 完了                                 |
|  **F5**  | AI 抽出・カレンダー登録 | 締切を見つけてカレンダーに入る    | ✅ 完了                                 |
|  **F6**  | 書類・ファイル          | 自己 PR やファイルを保存できる    | 🚧 文章まで（ファイルは R2 の準備待ち） |
|  **F7**  | ホーム・PWA・仕上げ     | 毎日使える形になる                | ✅ 完了                                 |
|  **F8**  | 公開準備・リリース      | Google の審査を通して誰でも使える | 🚧 実装中                               |

<details>
<summary><b>F1 で確かめたこと・決めたこと</b></summary>

- **Express は Cloudflare Workers で動く**：Express 5 ＋ pg ＋ Hyperdrive で DB 接続まで確認。Hono などへの切り替えは不要
- **Next.js と Express は同じドメイン**：`/api/*` は Service Binding で Express へ。Cookie を共有でき、CORS 不要
- **PostgreSQL は Supabase（東京）**：Hyperdrive・マイグレーションとも Session pooler で接続
- **マイグレーションは Drizzle**：DB 設計の 8 テーブルを F1 で作成済み
- **main への push で自動デプロイ**：本番 URL の `/api/health` が DB に接続して `{"ok":true,"db":"ok"}` を返すことを確認

</details>

---

## 📚 設計ドキュメント

コードを書く前に「企画 → 要件 → 設計」を Notion でまとめ、[`docs/`](./docs/README.md) に転記しています。

| #   | ドキュメント                                | 内容                                                       |
| --- | ------------------------------------------- | ---------------------------------------------------------- |
| 1   | [企画](./docs/01-planning.md)               | 課題・ターゲット・価値提案・競合と差別化・MVP 機能         |
| 2   | [要件定義](./docs/02-requirements.md)       | 機能要件・非機能要件（セキュリティ・パフォーマンス・環境） |
| 3   | [技術スタック](./docs/03-tech-stack.md)     | 言語・FW・DB・認証・インフラと選定理由                     |
| 4   | [画面設計](./docs/04-screens.md)            | 画面一覧・遷移・表示項目・ワイヤーフレーム（Figma）        |
| 5   | [アーキテクチャ](./docs/05-architecture.md) | 全体図・処理の流れ・セキュリティ                           |
| 6   | [DB 設計](./docs/06-database.md)            | 8 テーブルの定義と ER 図                                   |
| 7   | [API・認証・インフラ](./docs/07-api.md)     | REST エンドポイント 24 本・認証方式・デプロイ              |
| 8   | [開発フェーズ](./docs/08-phases.md)         | F1〜F8 の目的・作るもの・完了条件                          |

---

## 🛠️ 運用

本番で動かし続けるための手順。開発者（運営者）向け。

<details>
<summary><b>ログとエラーを見る</b></summary>

- web・api とも Workers Logs を有効にしている（`wrangler.jsonc` の `observability`）。Cloudflare のダッシュボード → Workers & Pages → `job-hunt-api`（または `job-hunt-web`）→ **Logs** で見られる
- その場で流れるログを見る：`cd apps/api && pnpm exec wrangler tail`
- 毎時のメール取り込みのログ（`gmail sync`）：ユーザー ID と件数・結果だけを出す（メールの中身は出さない）

| ログの `status` / `reason`    | 意味                                      | すること                                                |
| ----------------------------- | ----------------------------------------- | ------------------------------------------------------- |
| `synced`                      | 取り込めた                                | なし                                                    |
| `skipped` / `reauth_required` | Google の連携切れ                         | 本人に再ログインしてもらう（テストモードでは 7 日ごと） |
| `skipped` / `ai_user_limit`   | その人が AI の 1 日の上限に達した         | 翌日に続きから取り込む。続くなら上限や原因を見直す      |
| `skipped` / `ai_total_limit`  | 全員の AI の 1 日の上限に達した           | 費用の確認。必要なら `AI_DAILY_CALLS_TOTAL` を見直す    |
| `gmail sync failed`           | 取り込みの途中で失敗（Gemini の混雑など） | 次の回にやり直すので、たまになら放っておいてよい        |

- エラーの画面に出る「エラー番号」は、web のログの `digest` と同じ。問い合わせのときに番号をもらって照らし合わせる
- 通知がほしいときは、ダッシュボードの Notifications で Workers のエラー率のアラートを作る

</details>

<details>
<summary><b>AI（Gemini）の費用を抑える</b></summary>

- **アプリ側の上限**：`apps/api/wrangler.jsonc` の `vars`
  - `AI_DAILY_EMAILS_PER_USER`（初期値 300）：1 人が 1 日に AI に送れるメールの数
  - `AI_DAILY_CALLS_TOTAL`（初期値 1000）：全員あわせて 1 日に AI を呼べる回数
  - `GEMINI_MODEL`：使うモデル（初期値 `gemini-3.5-flash-lite`）
- **Google Cloud 側の上限（必ず設定する）**：Gemini の API キーを作ったプロジェクトで
  1. 「お支払い」→「予算とアラート」で月の予算（例：500 円）を作り、50%・90%・100% でメールが届くようにする
  2. 「API とサービス」→「Generative Language API」→「割り当て」で、1 日のリクエスト数の上限を下げる
- **無料枠と有料枠**：無料枠では、送った内容が Google のサービス改善に使われることがある（プライバシーポリシーにもそう書いている）。有料枠に切り替えたら、プライバシーポリシーの「3. 外部の AI サービスへの送信」を書き換える
- AI のキー（`AI_API_KEY`）を消すと、仮ルール（キーワード）の判定に戻る

</details>

<details>
<summary><b>バックアップと復元</b></summary>

- GitHub Actions の「本番データのバックアップ」（`.github/workflows/backup.yml`）が、毎週月曜 3:00（日本時間）に本番 DB のダンプを取り、**パスフレーズで暗号化して**成果物（30 日保存）に置く。手動でも Run workflow で動かせる
- 準備：Settings → Environments → `production` → Secrets に `BACKUP_PASSPHRASE`（`openssl rand -base64 32` などで作る）を登録し、**パスワード管理アプリに控える**（なくすと復元できない）
- このリポジトリは公開なので、暗号化していないダンプを成果物・Issue などに置かない
- メール本文と Google のトークンは DB の中でも暗号化しているので、復元した DB を使うには同じ `ENCRYPTION_KEY` も必要

復元の手順：

```bash
# 1. Actions の実行結果から db-backup をダウンロードして展開し、復号する
BACKUP_PASSPHRASE='（控えたパスフレーズ）' openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
  -pass env:BACKUP_PASSPHRASE -in backup-YYYYMMDD.dump.enc -out backup.dump

# 2. 中身を確かめる
docker run --rm -v "$PWD:/w" postgres:18 pg_restore --list /w/backup.dump

# 3. 復元する（先に復元先が正しいか必ず確かめる。--clean は既存のテーブルを消して作り直す）
docker run --rm -v "$PWD:/w" -e DATABASE_URL postgres:18 \
  sh -c 'pg_restore --clean --if-exists --no-owner --dbname "$DATABASE_URL" /w/backup.dump'

# 4. 終わったら、復号したダンプを消す
rm backup.dump
```

</details>

<details>
<summary><b>Google の審査と公開</b></summary>

今は OAuth 同意画面が **テストモード**（登録したテストユーザー 100 人まで、Gmail の権限を使うとログインの有効期限が 7 日）。

- **テストモードのまま使う**（今の方針）：Google Cloud Console →「OAuth 同意画面」→「対象」でテストユーザーにメールアドレスを足す。使ってもらう人は週 1 回ほどログインし直す
- **一般公開する場合**（独自ドメインが必要）
  1. 独自ドメインを取り、Cloudflare に追加して web の Worker につなぐ。Google Search Console でドメインの所有を確認する
  2. OAuth 同意画面に、ホームページ・プライバシーポリシー・利用規約の URL（独自ドメイン）と、承認済みドメインを入れる
  3. スコープごとに使う理由を書く（`gmail.readonly`：就活メールから締切・選考日の候補を作る／`calendar.events`：利用者が選んだ予定だけをカレンダーに追加する）
  4. デモ動画（ログイン → 同意画面 → メールの一覧 → 候補をカレンダーに登録 → 設定で連携解除・削除）を YouTube に限定公開で上げる
  5. Gmail の権限は「制限付きスコープ」なので、第三者のセキュリティ審査（CASA）も必要になる。数週間かかり、費用がかかることもある

</details>

<details>
<summary><b>定期的にやること</b></summary>

- 毎週：Actions の「本番データのバックアップ」が成功しているか見る
- 毎月：Google Cloud の請求額、Cloudflare・Supabase の使用量（無料枠の残り）を見る
- Supabase の無料プランは 1 週間アクセスがないと一時停止する。毎時の取り込みが動いていれば止まらないが、止まったらダッシュボードから再開する
- GitHub は、リポジトリに 60 日動きがないと定期実行（バックアップ）を止める。止まったら Actions の画面から有効に戻す

</details>

---

## 🚀 開発の始め方

### 必要なもの

- Node.js ＋ pnpm（バージョンは `package.json` の `packageManager` で固定。足りなければ自動で取得される）
- Docker（ローカルの PostgreSQL 用）

### セットアップ

```bash
pnpm install
cp .env.example .env                              # ローカル DB の設定
cp apps/api/.dev.vars.example apps/api/.dev.vars  # Google の OAuth クライアント・暗号化の鍵など
cp apps/web/.dev.vars.example apps/web/.dev.vars  # 同上（AUTH_SECRET も）。値の入れ方は下の「Google ログインの準備」
pnpm db:up                                        # DB を起動
pnpm db:migrate                                   # テーブルを作る
pnpm dev                                          # http://localhost:3000 を開く
```

### コマンド

| コマンド                        | 内容                                                                       |
| ------------------------------- | -------------------------------------------------------------------------- |
| `pnpm dev`                      | web と api を同時起動（`/api/*` も 3000 番から呼べる）                     |
| `pnpm dev:web` / `pnpm dev:api` | web だけ（:3000）／ api だけ（:8787）                                      |
| `pnpm preview`                  | 本番と同じ形（OpenNext でビルドした web ＋ api の Worker）をローカルで起動 |
| `pnpm lint` / `pnpm typecheck`  | Lint ／ 型チェック                                                         |
| `pnpm test`                     | テスト（Vitest）                                                           |
| `pnpm build`                    | すべてのパッケージをビルド                                                 |
| `pnpm format`                   | Prettier で整形（`pnpm format:check` で確認だけ）                          |

`wrangler.jsonc` を変更したら、型を再生成する：`pnpm --filter @job-hunt/api cf-typegen`・`pnpm --filter @job-hunt/web cf-typegen`

### 開発用と本番の環境

|          | 開発用（ローカル）                     | 本番                                        |
| -------- | -------------------------------------- | ------------------------------------------- |
| web・api | `pnpm dev`（next dev ＋ wrangler dev） | Cloudflare Workers                          |
| DB       | Docker の PostgreSQL                   | Supabase（Hyperdrive 経由）                 |
| 秘密情報 | `apps/{web,api}/.dev.vars`             | Cloudflare Secrets（`wrangler secret put`） |
| デプロイ | なし                                   | main への push で GitHub Actions が実行     |

<details>
<summary><b>🐘 ローカル DB（Docker）</b></summary>

開発用の PostgreSQL を Docker で起動する（本番は Supabase）。

```bash
pnpm db:up            # 起動（準備ができるまで待つ）
pnpm db:psql          # psql で接続
pnpm db:down          # 停止（データは残る）
pnpm db:reset         # データを消して作り直す
```

接続文字列：`postgresql://job_hunt:job_hunt@localhost:5432/job_hunt`

api（wrangler dev）は `apps/api/wrangler.jsonc` の `localConnectionString` でこの DB につなぐ。`.env` でユーザー名やポートを変えたときは、環境変数 `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` に接続文字列を入れて上書きする。

</details>

<details>
<summary><b>🧬 マイグレーション（Drizzle）</b></summary>

テーブル定義は `packages/db/src/schema.ts`（[docs/06-database.md](./docs/06-database.md) に対応）。マイグレーションの SQL は `packages/db/migrations/` に生成される。

```bash
pnpm db:migrate    # 未適用のマイグレーションを DB に反映（初回はこれで全テーブルができる）
pnpm db:generate   # schema.ts を変えたら、差分のマイグレーション SQL を生成（--name で名前を付けられる）
pnpm db:studio     # ブラウザで DB の中身を見る
```

接続先は `DATABASE_URL`（未設定ならリポジトリ直下の `.env`）。本番のマイグレーションはデプロイのときに GitHub Actions が実行する。

</details>

<details>
<summary><b>⚙️ CI・デプロイ</b></summary>

`.github/workflows/ci.yml`

- PR と main への push のたびに、フォーマット・Lint・型チェック・テスト・ビルドを確認する
- main への push では、続けて本番へデプロイする：DB マイグレーション → api → web の順（web が api への Service Binding を持つので api が先）

</details>

<details>
<summary><b>☁️ 本番の準備（最初の 1 回）</b></summary>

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
   - `DATABASE_URL`：Supabase の接続文字列（マイグレーション・バックアップ用）
   - `BACKUP_PASSPHRASE`：バックアップを暗号化するパスフレーズ（「🛠️ 運用」のバックアップを参照）
5. main に push（PR をマージ）すると、デプロイが走る。`https://job-hunt-web.<アカウントのサブドメイン>.workers.dev/` で空ページ、`/api/health` で `{"ok":true,"db":"ok"}` が返れば F1 完了

#### Cloudflare Secrets

秘密の値はコードや wrangler.jsonc に書かず、Cloudflare Secrets に入れる。値は対話で入力する（コマンドに直接書かない）。

| 名前                   | web | api | 内容                                                                                   |
| ---------------------- | :-: | :-: | -------------------------------------------------------------------------------------- |
| `AUTH_SECRET`          |  ✓  |     | Auth.js の Cookie・トークンの署名（`openssl rand -base64 32`）                         |
| `GOOGLE_CLIENT_ID`     |  ✓  |  ✓  | Google Cloud の OAuth クライアント ID                                                  |
| `GOOGLE_CLIENT_SECRET` |  ✓  |  ✓  | 同 クライアントシークレット（api はトークンの更新に使う）                              |
| `ENCRYPTION_KEY`       |  ✓  |  ✓  | トークン・メール本文の暗号化の鍵（`openssl rand -base64 32`）。**web と api で同じ値** |
| `AI_API_KEY`           |     |  ✓  | Gemini の API キー（Google AI Studio で作る）。なければ仮ルールで判定する              |

```bash
cd apps/web && pnpm exec wrangler secret put AUTH_SECRET
cd apps/api && pnpm exec wrangler secret put ENCRYPTION_KEY
```

ローカルでは同じ名前で `apps/web/.dev.vars`・`apps/api/.dev.vars` に書く（Git には入らない）。

#### Google ログインの準備（F2）

1. [Google Cloud Console](https://console.cloud.google.com/) でプロジェクトを作る
2. 「API とサービス」→「ライブラリ」で **Gmail API** と **Google Calendar API** を有効にする
3. 「OAuth 同意画面」：ユーザーの種類は「外部」、公開ステータスは「テスト」。テストユーザーに自分の Gmail を追加する。スコープに `gmail.readonly`・`calendar.events` を追加する
4. 「認証情報」→「OAuth クライアント ID」（種類：ウェブ アプリケーション）。承認済みのリダイレクト URI：
   - `http://localhost:3000/api/auth/callback/google`（開発）
   - `https://job-hunt-web.<アカウントのサブドメイン>.workers.dev/api/auth/callback/google`（本番）
5. クライアント ID・シークレットを `.dev.vars` と Cloudflare Secrets に入れる

> テストモードのあいだは、リフレッシュトークンが 7 日で切れる（設定画面に「連携切れ」と出たら、ログインし直す）。公開（F8）で審査を通すと切れなくなる。

> Supabase の無料プランは、1 週間アクセスがないとプロジェクトが一時停止する。止まったらダッシュボードから再開する。

</details>

---

<div align="center">

**設計資料**：Notion「就活状況一括管理アプリ」 ／ [docs/](./docs/README.md)

Made with ☕ by [@koume21](https://github.com/koume21)

</div>
