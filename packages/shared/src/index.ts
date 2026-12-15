// 値は docs/06-database.md の CHECK 制約と揃える

/** 企業の選考状況（Company.status） */
export const COMPANY_STATUSES = [
  "entry", // エントリー
  "document", // 書類選考
  "aptitude", // 適性検査
  "interview", // 面接
  "offer", // 内定
  "declined", // 辞退
  "rejected", // 不採用
] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];

/** 募集要項の状態（Company.job_description_status） */
export const JOB_DESCRIPTION_STATUSES = ["none", "fetched", "failed", "manual"] as const;
export type JobDescriptionStatus = (typeof JOB_DESCRIPTION_STATUSES)[number];

/** 予定の種類（Schedule.kind） */
export const SCHEDULE_KINDS = ["deadline", "selection", "event", "other"] as const;
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number];

/** 予定の状態（Schedule.status）。pending = 未確認の候補 */
export const SCHEDULE_STATUSES = ["pending", "registered", "dismissed"] as const;
export type ScheduleStatus = (typeof SCHEDULE_STATUSES)[number];

/**
 * Google 連携の状態（設定画面に表示する）
 * - connected：使える（アクセストークンが有効、または更新できた）
 * - expired：連携切れ。リフレッシュトークンが取り消された・期限切れ。もう一度ログインが必要
 * - disconnected：連携していない
 * - unavailable：Google 側の一時的な失敗で確かめられなかった
 */
export const GOOGLE_CONNECTION_STATUSES = [
  "connected",
  "expired",
  "disconnected",
  "unavailable",
] as const;
export type GoogleConnectionStatus = (typeof GOOGLE_CONNECTION_STATUSES)[number];

/** GET /api/me のレスポンス（docs/07-api.md「設定・アカウント」） */
export interface MeResponse {
  name: string | null;
  email: string;
  image: string | null;
  google: {
    status: GoogleConnectionStatus;
    /** Gmail の読み取りを許可されているか */
    gmail: boolean;
    /** カレンダーへの予定の追加を許可されているか */
    calendar: boolean;
  };
  /** 最後にメールを取得した日時（ISO 8601）。まだなら null */
  lastSyncedAt: string | null;
}

// ---------------------------------------------------------------------------
// メール（docs/07-api.md「メール」）
// ---------------------------------------------------------------------------

/** メールに付いている企業（企業の登録は F4） */
export interface EmailCompany {
  id: string;
  name: string;
}

/** GET /api/emails の 1 件 */
export interface EmailListItem {
  id: string;
  subject: string;
  fromName: string | null;
  fromAddress: string;
  /** 受信日時（ISO 8601） */
  receivedAt: string;
  isRead: boolean;
  /** 本文の冒頭（改行をまとめて 80 文字まで） */
  preview: string;
  company: EmailCompany | null;
}

/** GET /api/emails のレスポンス */
export interface EmailListResponse {
  items: EmailListItem[];
  /** 続きを取るときに ?cursor= に渡す値。もうなければ null */
  nextCursor: string | null;
}

/** このメールから見つけた予定（AI での抽出は F5） */
export interface EmailSchedule {
  id: string;
  title: string;
  kind: ScheduleKind;
  /** 日時（ISO 8601） */
  startsAt: string;
  status: ScheduleStatus;
}

/** GET /api/emails/:id のレスポンス */
export interface EmailDetail extends EmailListItem {
  /** 復号した本文（テキスト） */
  body: string;
  schedules: EmailSchedule[];
}

/** PATCH /api/emails/:id で送る内容（どちらも任意） */
export interface EmailUpdateRequest {
  isRead?: boolean;
  /** 企業の付け直し。null で外す */
  companyId?: string | null;
}

/**
 * Next.js（apps/web の /api/[...path]）が Express へ渡すときに付ける、ブラウザが開いているホスト。
 * ローカル開発ではバインディングを通ると Host が 127.0.0.1:ポート に変わるため、Origin チェックではこちらを使う。
 * Express は Next.js からしか呼べない（workers.dev に公開していない）ので、Next.js が必ず上書きするこの値は信頼できる。
 */
export const APP_HOST_HEADER = "x-job-hunt-app-host";

/** API のエラーレスポンス（docs/07-api.md） */
export interface ApiError {
  error: { code: string; message: string };
}

export * from "./crypto";
