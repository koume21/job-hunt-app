// /api/schedules の本文・クエリの読み取り（DB に依存しないのでテストしやすい）
import {
  SCHEDULE_KINDS,
  type ScheduleCreateRequest,
  type ScheduleKind,
  type ScheduleUpdateRequest,
} from "@job-hunt/shared";
import { isObject, isUuid, type Parsed } from "./validation";

export const TITLE_MAX = 100;

/** 一覧で絞り込める状態（削除した候補は一覧に出さない） */
export const LISTABLE_STATUSES = ["pending", "registered"] as const;
export type ListableStatus = (typeof LISTABLE_STATUSES)[number];

export interface ScheduleListQuery {
  status: ListableStatus | null;
  companyId: string | null;
  from: Date | null;
  to: Date | null;
}

export interface ScheduleFields {
  title: string;
  kind: ScheduleKind;
  startsAt: Date;
  companyId: string | null;
}

/** 日時の文字列（ISO 8601）を読む。タイムゾーンが必要（日本時間か UTC かを取り違えないため） */
export function parseDateTime(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?([zZ]|[+-]\d{2}:\d{2})$/.test(text)) {
    return null;
  }
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

function first(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

export function parseScheduleListQuery(query: Record<string, unknown>): Parsed<ScheduleListQuery> {
  const status = first(query.status);
  if (status !== undefined && !(LISTABLE_STATUSES as readonly unknown[]).includes(status)) {
    return { ok: false, message: "status は pending か registered を指定してください" };
  }
  const companyId = first(query.companyId);
  if (companyId !== undefined && !isUuid(companyId)) {
    return { ok: false, message: "companyId の形式が正しくありません" };
  }
  const dates: Record<"from" | "to", Date | null> = { from: null, to: null };
  for (const name of ["from", "to"] as const) {
    const raw = first(query[name]);
    if (raw === undefined) continue;
    const date = parseDateTime(raw);
    if (!date) return { ok: false, message: `${name} は日時（ISO 8601）で指定してください` };
    dates[name] = date;
  }
  return {
    ok: true,
    value: {
      status: (status as ListableStatus | undefined) ?? null,
      companyId: (companyId as string | undefined) ?? null,
      ...dates,
    },
  };
}

function parseTitle(value: unknown): Parsed<string> {
  const title = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (!title) return { ok: false, message: "予定の内容を入力してください" };
  if (title.length > TITLE_MAX) {
    return { ok: false, message: `予定の内容は ${TITLE_MAX} 文字以内にしてください` };
  }
  return { ok: true, value: title };
}

function parseKind(value: unknown): Parsed<ScheduleKind> {
  return (SCHEDULE_KINDS as readonly unknown[]).includes(value)
    ? { ok: true, value: value as ScheduleKind }
    : { ok: false, message: "予定の種類が正しくありません" };
}

function parseStartsAt(value: unknown): Parsed<Date> {
  const date = parseDateTime(value);
  return date ? { ok: true, value: date } : { ok: false, message: "日時の形式が正しくありません" };
}

function parseCompanyId(value: unknown): Parsed<string | null> {
  if (value === undefined || value === null || value === "") return { ok: true, value: null };
  return isUuid(value)
    ? { ok: true, value }
    : { ok: false, message: "企業の指定が正しくありません" };
}

export function parseScheduleCreate(body: unknown): Parsed<ScheduleFields> {
  if (!isObject(body)) return { ok: false, message: "JSON のオブジェクトで送ってください" };
  const input = body as Partial<Record<keyof ScheduleCreateRequest, unknown>>;
  const title = parseTitle(input.title);
  if (!title.ok) return title;
  const kind = parseKind(input.kind);
  if (!kind.ok) return kind;
  const startsAt = parseStartsAt(input.startsAt);
  if (!startsAt.ok) return startsAt;
  const companyId = parseCompanyId(input.companyId);
  if (!companyId.ok) return companyId;
  return {
    ok: true,
    value: {
      title: title.value,
      kind: kind.value,
      startsAt: startsAt.value,
      companyId: companyId.value,
    },
  };
}

/** 送られた項目だけを読む。1 つもなければエラー */
export function parseScheduleUpdate(body: unknown): Parsed<Partial<ScheduleFields>> {
  if (!isObject(body)) return { ok: false, message: "JSON のオブジェクトで送ってください" };
  const input = body as Partial<Record<keyof ScheduleUpdateRequest, unknown>>;
  const value: Partial<ScheduleFields> = {};
  if (input.title !== undefined) {
    const title = parseTitle(input.title);
    if (!title.ok) return title;
    value.title = title.value;
  }
  if (input.kind !== undefined) {
    const kind = parseKind(input.kind);
    if (!kind.ok) return kind;
    value.kind = kind.value;
  }
  if (input.startsAt !== undefined) {
    const startsAt = parseStartsAt(input.startsAt);
    if (!startsAt.ok) return startsAt;
    value.startsAt = startsAt.value;
  }
  if (input.companyId !== undefined) {
    const companyId = parseCompanyId(input.companyId);
    if (!companyId.ok) return companyId;
    value.companyId = companyId.value;
  }
  if (Object.keys(value).length === 0) {
    return { ok: false, message: "変更する項目を指定してください" };
  }
  return { ok: true, value };
}
