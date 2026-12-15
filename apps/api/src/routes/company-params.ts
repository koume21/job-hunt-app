// /api/companies の本文・クエリの読み取り（DB に依存しないのでテストしやすい）
import {
  COMPANY_STATUSES,
  type CompanyCreateRequest,
  type CompanyStatus,
  type CompanyUpdateRequest,
} from "@job-hunt/shared";
import { isObject, type Parsed } from "./validation";

export const NAME_MAX = 100;
export const URL_MAX = 2000;
/** 手入力の募集要項の上限（取得したものもこの長さで切る） */
export const JOB_DESCRIPTION_MAX = 20000;

function isStatus(value: unknown): value is CompanyStatus {
  return typeof value === "string" && (COMPANY_STATUSES as readonly string[]).includes(value);
}

/** 企業名をそろえる（前後の空白を消し、全角英数字・空白を半角にする） */
export function normalizeCompanyName(name: string): string {
  return name.normalize("NFKC").replace(/\s+/g, " ").trim();
}

function parseName(value: unknown): Parsed<string> {
  if (typeof value !== "string") return { ok: false, message: "企業名を入力してください" };
  const name = normalizeCompanyName(value);
  if (!name) return { ok: false, message: "企業名を入力してください" };
  if (name.length > NAME_MAX) {
    return { ok: false, message: `企業名は ${NAME_MAX} 文字以内にしてください` };
  }
  return { ok: true, value: name };
}

/** 採用ページの URL。空なら null。http・https だけを受け付ける */
export function parseRecruitUrl(value: unknown): Parsed<string | null> {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false, message: "URL の形式が正しくありません" };
  const text = value.trim();
  if (!text) return { ok: true, value: null };
  if (text.length > URL_MAX) return { ok: false, message: "URL が長すぎます" };
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, message: "URL の形式が正しくありません（https:// から入力してください）" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, message: "URL は http:// か https:// で始めてください" };
  }
  return { ok: true, value: url.toString() };
}

export function parseCompanyCreate(body: unknown): Parsed<Required<CompanyCreateRequest>> {
  if (!isObject(body)) return { ok: false, message: "JSON のオブジェクトで送ってください" };
  const name = parseName(body.name);
  if (!name.ok) return name;
  const recruitUrl = parseRecruitUrl(body.recruitUrl);
  if (!recruitUrl.ok) return recruitUrl;
  return { ok: true, value: { name: name.value, recruitUrl: recruitUrl.value } };
}

export function parseCompanyUpdate(body: unknown): Parsed<CompanyUpdateRequest> {
  if (!isObject(body)) return { ok: false, message: "JSON のオブジェクトで送ってください" };
  const value: CompanyUpdateRequest = {};

  if ("name" in body) {
    const name = parseName(body.name);
    if (!name.ok) return name;
    value.name = name.value;
  }
  if ("status" in body) {
    if (!isStatus(body.status)) return { ok: false, message: "選考状況の値が正しくありません" };
    value.status = body.status;
  }
  if ("recruitUrl" in body) {
    const url = parseRecruitUrl(body.recruitUrl);
    if (!url.ok) return url;
    value.recruitUrl = url.value;
  }
  if ("jobDescription" in body) {
    const text = body.jobDescription;
    if (text !== null && typeof text !== "string") {
      return { ok: false, message: "募集要項は文字で送ってください" };
    }
    if (typeof text === "string" && text.length > JOB_DESCRIPTION_MAX) {
      return { ok: false, message: `募集要項は ${JOB_DESCRIPTION_MAX} 文字以内にしてください` };
    }
    value.jobDescription = typeof text === "string" && text.trim() ? text.trim() : null;
  }
  if (Object.keys(value).length === 0) {
    return { ok: false, message: "変更する項目を送ってください" };
  }
  return { ok: true, value };
}

/** GET /api/companies の ?status= */
export function parseStatusFilter(value: unknown): Parsed<CompanyStatus | null> {
  if (value === undefined) return { ok: true, value: null };
  if (!isStatus(value)) return { ok: false, message: "status の値が正しくありません" };
  return { ok: true, value };
}

/** 企業リストの並び：次の予定が近い順、予定のない企業はあと（その中は登録の新しい順） */
export function sortCompanies<
  T extends { nextSchedule: { startsAt: string } | null; createdAt: Date },
>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.nextSchedule && b.nextSchedule) {
      return a.nextSchedule.startsAt.localeCompare(b.nextSchedule.startsAt);
    }
    if (a.nextSchedule) return -1;
    if (b.nextSchedule) return 1;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });
}
