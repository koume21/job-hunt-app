// /api/documents の本文の読み取り（DB に依存しないのでテストしやすい）
import type { DocumentCreateRequest, DocumentUpdateRequest } from "@job-hunt/shared";
import { isObject, type Parsed } from "./validation";

export const TITLE_MAX = 50;
/** 本文の上限（ES は長くても数千字。誤って巨大な文字列を保存しないための上限） */
export const BODY_MAX = 20000;
/** 1 人が作れる項目の数 */
export const DOCUMENT_LIMIT = 50;

export interface DocumentFields {
  title: string;
  body: string;
}

function parseTitle(value: unknown): Parsed<string> {
  const title = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (!title) return { ok: false, message: "項目名を入力してください" };
  if (title.length > TITLE_MAX) {
    return { ok: false, message: `項目名は ${TITLE_MAX} 文字以内にしてください` };
  }
  return { ok: true, value: title };
}

function parseBody(value: unknown): Parsed<string> {
  if (typeof value !== "string") return { ok: false, message: "本文の形式が正しくありません" };
  // 改行を \n にそろえる（文字数の数え方・書き出しを端末によらず同じにする）
  const body = value.replace(/\r\n?/g, "\n");
  if (body.length > BODY_MAX) {
    return { ok: false, message: `本文は ${BODY_MAX.toLocaleString()} 文字以内にしてください` };
  }
  return { ok: true, value: body };
}

export function parseDocumentCreate(body: unknown): Parsed<DocumentFields> {
  if (!isObject(body)) return { ok: false, message: "JSON のオブジェクトで送ってください" };
  const input = body as Partial<Record<keyof DocumentCreateRequest, unknown>>;
  const title = parseTitle(input.title);
  if (!title.ok) return title;
  const text = input.body === undefined ? { ok: true as const, value: "" } : parseBody(input.body);
  if (!text.ok) return text;
  return { ok: true, value: { title: title.value, body: text.value } };
}

/** 送られた項目だけを読む。1 つもなければエラー */
export function parseDocumentUpdate(body: unknown): Parsed<Partial<DocumentFields>> {
  if (!isObject(body)) return { ok: false, message: "JSON のオブジェクトで送ってください" };
  const input = body as Partial<Record<keyof DocumentUpdateRequest, unknown>>;
  const value: Partial<DocumentFields> = {};
  if (input.title !== undefined) {
    const title = parseTitle(input.title);
    if (!title.ok) return title;
    value.title = title.value;
  }
  if (input.body !== undefined) {
    const text = parseBody(input.body);
    if (!text.ok) return text;
    value.body = text.value;
  }
  if (Object.keys(value).length === 0) {
    return { ok: false, message: "変更する項目を指定してください" };
  }
  return { ok: true, value };
}
