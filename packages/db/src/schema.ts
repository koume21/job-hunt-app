// テーブル定義（docs/06-database.md）
// - DB のカラム名は snake_case。TS のプロパティ名は camelCase だが、
//   Auth.js の Drizzle アダプターが使う User・Account・Session は、アダプターが求める名前に合わせている。
// - どのテーブルも users に紐づき、ユーザーを消すと一緒に消える（onDelete: "cascade"）。
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  customType,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import {
  COMPANY_STATUSES,
  JOB_DESCRIPTION_STATUSES,
  SCHEDULE_KINDS,
  SCHEDULE_STATUSES,
} from "@job-hunt/shared";

/** PostgreSQL の bytea（暗号化したメール本文・IV） */
const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType: () => "bytea",
});

/** timestamptz。日時はすべてタイムゾーン付きで持つ */
const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

const createdAt = () => timestamptz("created_at").notNull().defaultNow();
const updatedAt = () =>
  timestamptz("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/** CHECK 制約：column の値を values のどれかに限る */
const oneOf = (column: string, values: readonly string[]) =>
  sql.raw(`${column} in (${values.map((v) => `'${v}'`).join(", ")})`);

// ---------------------------------------------------------------------------
// User・Account・Session（Auth.js）
// ---------------------------------------------------------------------------

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: timestamptz("email_verified"),
  image: text("image"),
  /** Gmail の前回取得位置（差分取得用） */
  gmailHistoryId: text("gmail_history_id"),
  /**
   * 直近 30 日分の取り込み（初回・取得位置が古すぎたとき）の途中位置。
   * この日時より前のメールがまだ残っている。NULL なら取り込み済み（apps/api/src/gmail/sync.ts）
   */
  gmailBackfillBefore: timestamptz("gmail_backfill_before"),
  lastSyncedAt: timestamptz("last_synced_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    /** 暗号化して保存する */
    access_token: text("access_token"),
    /** 暗号化して保存する */
    refresh_token: text("refresh_token"),
    /** アクセストークンの有効期限（UNIX 秒） */
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    /** Auth.js のアダプターが求めるカラム（Google では使わない） */
    session_state: text("session_state"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique("accounts_provider_account_unique").on(t.provider, t.providerAccountId)],
);

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionToken: text("session_token").notNull().unique(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamptz("expires").notNull(),
});

// ---------------------------------------------------------------------------
// Company（企業）
// ---------------------------------------------------------------------------

export const companies = pgTable(
  "companies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    recruitUrl: text("recruit_url"),
    status: text("status", { enum: COMPANY_STATUSES }).notNull().default("entry"),
    jobDescription: text("job_description"),
    jobDescriptionStatus: text("job_description_status", { enum: JOB_DESCRIPTION_STATUSES })
      .notNull()
      .default("none"),
    jobDescriptionFetchedAt: timestamptz("job_description_fetched_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("companies_user_name_unique").on(t.userId, t.name),
    check("companies_status_check", oneOf("status", COMPANY_STATUSES)),
    check(
      "companies_job_description_status_check",
      oneOf("job_description_status", JOB_DESCRIPTION_STATUSES),
    ),
  ],
);

// ---------------------------------------------------------------------------
// Email（就活メール）
// ---------------------------------------------------------------------------

export const emails = pgTable(
  "emails",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
    /**
     * AI がメールから見つけた企業名。登録済みの企業に結びつかなかったときに残し、
     * 画面で「この企業を追加」を出したり、あとで企業を追加したときに結びつけたりする（F5）
     */
    companyNameGuess: text("company_name_guess"),
    gmailMessageId: text("gmail_message_id").notNull(),
    subject: text("subject").notNull(),
    fromName: text("from_name"),
    fromAddress: text("from_address").notNull(),
    receivedAt: timestamptz("received_at").notNull(),
    /** 本文（AES-GCM で暗号化） */
    bodyEncrypted: bytea("body_encrypted").notNull(),
    /** 暗号化に使った IV */
    bodyIv: bytea("body_iv").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    unique("emails_user_gmail_message_unique").on(t.userId, t.gmailMessageId),
    index("emails_user_received_at_idx").on(t.userId, t.receivedAt.desc()),
  ],
);

// ---------------------------------------------------------------------------
// Schedule（締切・予定。未確認の候補と登録済みの予定を status で分ける）
// ---------------------------------------------------------------------------

export const schedules = pgTable(
  "schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
    emailId: uuid("email_id").references(() => emails.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    kind: text("kind", { enum: SCHEDULE_KINDS }).notNull(),
    startsAt: timestamptz("starts_at").notNull(),
    status: text("status", { enum: SCHEDULE_STATUSES }).notNull().default("pending"),
    googleEventId: text("google_event_id"),
    registeredAt: timestamptz("registered_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("schedules_user_status_starts_at_idx").on(t.userId, t.status, t.startsAt),
    check("schedules_kind_check", oneOf("kind", SCHEDULE_KINDS)),
    check("schedules_status_check", oneOf("status", SCHEDULE_STATUSES)),
  ],
);

// ---------------------------------------------------------------------------
// Document（書類の文章）・File（アップロードしたファイル。本体は R2）
// ---------------------------------------------------------------------------

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const files = pgTable("files", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  r2Key: text("r2_key").notNull().unique(),
  contentType: text("content_type").notNull(),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  createdAt: createdAt(),
});

// ---------------------------------------------------------------------------
// AiUsage（AI の 1 日あたりの利用量。費用の上限のため。F8）
// ---------------------------------------------------------------------------

export const aiUsage = pgTable(
  "ai_usage",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** 日本時間の日付（YYYY-MM-DD） */
    day: text("day").notNull(),
    /** AI の呼び出し回数 */
    calls: integer("calls").notNull().default(0),
    /** AI に送ったメールの数 */
    emails: integer("emails").notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] }), index("ai_usage_day_idx").on(t.day)],
);
