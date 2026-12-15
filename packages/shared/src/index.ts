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

// ---------------------------------------------------------------------------
// 表示名
// ---------------------------------------------------------------------------

/** 選考状況の表示名 */
export const COMPANY_STATUS_LABELS: Record<CompanyStatus, string> = {
  entry: "エントリー",
  document: "書類選考",
  aptitude: "適性検査",
  interview: "面接",
  offer: "内定",
  declined: "辞退",
  rejected: "不採用",
};

/** 予定の種類の表示名 */
export const SCHEDULE_KIND_LABELS: Record<ScheduleKind, string> = {
  deadline: "締切",
  selection: "面接・試験",
  event: "説明会など",
  other: "その他",
};

// ---------------------------------------------------------------------------
// 締切・予定（docs/07-api.md「締切・予定」）
// ---------------------------------------------------------------------------

/** 予定・候補の 1 件 */
export interface ScheduleItem {
  id: string;
  title: string;
  kind: ScheduleKind;
  /** 日時（ISO 8601） */
  startsAt: string;
  status: ScheduleStatus;
  company: EmailCompany | null;
  /** 見つけた元のメール。手入力なら null */
  email: { id: string; subject: string } | null;
  /** 企業が付いていないとき、AI が元のメールから見つけた企業名（「この企業を追加」に使う） */
  companyNameGuess: string | null;
  /** Google カレンダーに登録済みか */
  onCalendar: boolean;
}

// ---------------------------------------------------------------------------
// 企業（docs/07-api.md「企業（募集状況）」）
// ---------------------------------------------------------------------------

/** GET /api/companies の 1 社 */
export interface CompanyListItem {
  id: string;
  name: string;
  status: CompanyStatus;
  recruitUrl: string | null;
  jobDescriptionStatus: JobDescriptionStatus;
  /** 登録済みで、これからの予定のうち一番近いもの */
  nextSchedule: { id: string; title: string; kind: ScheduleKind; startsAt: string } | null;
  /** 未確認の候補の数 */
  pendingCount: number;
}

/** GET /api/companies のレスポンス */
export interface CompanyListResponse {
  items: CompanyListItem[];
}

/** 企業の詳細に出すメール */
export interface CompanyEmail {
  id: string;
  subject: string;
  fromName: string | null;
  fromAddress: string;
  receivedAt: string;
  isRead: boolean;
}

/** GET /api/companies/:id のレスポンス */
export interface CompanyDetail extends CompanyListItem {
  jobDescription: string | null;
  /** 募集要項を取得した日時（ISO 8601） */
  jobDescriptionFetchedAt: string | null;
  emails: CompanyEmail[];
  schedules: ScheduleItem[];
}

/** POST /api/companies で送る内容 */
export interface CompanyCreateRequest {
  name: string;
  recruitUrl?: string | null;
}

/** PATCH /api/companies/:id で送る内容（どれも任意） */
export interface CompanyUpdateRequest {
  name?: string;
  status?: CompanyStatus;
  recruitUrl?: string | null;
  /** 募集要項の手入力（状態は manual になる）。null で消す */
  jobDescription?: string | null;
}

/** GET /api/schedules の結果 */
export interface ScheduleListResponse {
  items: ScheduleItem[];
}

/** POST /api/schedules で送る内容（手入力の予定。そのままカレンダーに登録する） */
export interface ScheduleCreateRequest {
  title: string;
  kind: ScheduleKind;
  /** 日時（ISO 8601） */
  startsAt: string;
  companyId?: string | null;
}

/** PATCH /api/schedules/:id で送る内容（どれも任意） */
export type ScheduleUpdateRequest = Partial<ScheduleCreateRequest>;

/** GET /api/home の結果（ホーム画面） */
export interface HomeResponse {
  /** 未確認の候補。items は日時の早い 2 件だけ */
  pending: { count: number; items: ScheduleItem[] };
  /** 登録済みの予定のうち、今日（日本時間）から 7 日分 */
  upcoming: ScheduleItem[];
  /** 選考状況ごとの社数 */
  statusCounts: Record<CompanyStatus, number>;
  totalCompanies: number;
  /** 最後にメールを取り込んだ日時（ISO 8601）。まだなら null */
  lastSyncedAt: string | null;
}

/** GET /api/nav の結果（メニューに出す、未確認の候補の件数と最後の取り込み日時） */
export interface NavResponse {
  pendingCount: number;
  lastSyncedAt: string | null;
}

/** 書類（自己 PR などの文章） */
export interface DocumentItem {
  id: string;
  /** 項目名（自己 PR、ガクチカ など） */
  title: string;
  body: string;
  /** 最終保存日時（ISO 8601） */
  updatedAt: string;
}

/** GET /api/documents の結果（作った順） */
export interface DocumentListResponse {
  items: DocumentItem[];
}

/** POST /api/documents で送る内容 */
export interface DocumentCreateRequest {
  title: string;
  body?: string;
}

/** PATCH /api/documents/:id で送る内容（どれも任意） */
export type DocumentUpdateRequest = Partial<DocumentCreateRequest>;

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
export * from "./document-text";
