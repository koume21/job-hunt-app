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

/** API のエラーレスポンス（docs/07-api.md） */
export interface ApiError {
  error: { code: string; message: string };
}

export * from "./crypto";
