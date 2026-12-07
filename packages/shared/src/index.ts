/** 選考ステータス */
export const APPLICATION_STATUSES = [
  "未エントリー",
  "エントリー済",
  "書類選考",
  "適性検査",
  "一次面接",
  "二次面接",
  "最終面接",
  "内定",
  "辞退",
  "お見送り",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** 応募企業 1 件分（Notion データベースの 1 行に対応） */
export interface Company {
  id: string;
  name: string;
  status: ApplicationStatus;
  industry?: string;
  nextEventAt?: string; // ISO 8601
  url?: string;
  memo?: string;
}
