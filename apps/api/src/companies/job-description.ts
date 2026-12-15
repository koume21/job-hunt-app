// 採用ページの URL から募集要項の本文を読む（docs/08-phases.md F4）。
// 取れなければ「読み取れなかった」とし、画面で手入力に切り替えてもらう。
// DB・Cloudflare には依存しない（テストしやすくするため）。
//
// 読み取れない主な場合：
// - JavaScript で中身を作るページ（取りに行った HTML に本文がない）
// - ログインが必要なページ、ボットを弾くページ、PDF など HTML 以外
import { decodeBytes, htmlToText } from "../lib/html";

/** 待つ時間の上限 */
const TIMEOUT_MS = 10_000;
/** 読む大きさの上限（大きなページで時間・メモリを使いすぎないように） */
const MAX_BYTES = 2 * 1024 * 1024;
/** 保存する本文の上限（手入力の上限と同じ） */
export const MAX_TEXT_LENGTH = 20_000;
/** これより短ければ本文が取れていないとみなす */
const MIN_TEXT_LENGTH = 200;

/** 募集要項らしいページに出てくる言葉。1 つもなければ読み取れなかったとみなす */
const JOB_KEYWORDS = [
  "募集",
  "応募",
  "職種",
  "仕事内容",
  "業務内容",
  "勤務地",
  "給与",
  "初任給",
  "待遇",
  "福利厚生",
  "選考",
  "採用",
  "休日",
  "求める人物",
  "必須",
];

export type JobDescriptionResult =
  | { ok: true; text: string }
  | { ok: false; reason: "blocked_url" | "http_error" | "not_html" | "too_short" | "network" };

/**
 * 取りに行ってよい URL か。http・https だけで、自分のパソコンや社内向けのアドレスは取りに行かない
 * （SSRF 対策。Workers からは社内網に届かないが、ローカル開発では届いてしまうため）
 */
export function isFetchableUrl(text: string): boolean {
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (url.username || url.password) return false;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
  if (host.endsWith(".internal")) return false;
  // "intranet" のようなドットのない名前（社内向けの名前）。IPv6 は下で断る
  if (!host.includes(".") && !host.includes(":")) return false;
  // IPv4 の私用・ループバック・リンクローカル
  const v4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 10 || a === 127 || a === 0) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
  }
  // IPv6 はまとめて断る（採用ページを IPv6 のアドレスで書くことはまずない）
  if (host.includes(":")) return false;
  return true;
}

/** Content-Type と HTML の meta から charset を探す */
function findCharset(contentType: string | null, head: Uint8Array): string | undefined {
  const fromHeader = contentType?.match(/charset\s*=\s*"?([^";\s]+)/i)?.[1];
  if (fromHeader) return fromHeader;
  // 先頭の ASCII 部分だけを見る（meta は <head> の初めの方にある）
  const ascii = new TextDecoder("latin1").decode(head.subarray(0, 4096));
  return ascii.match(/<meta[^>]+charset\s*=\s*["']?([\w-]+)/i)?.[1];
}

/** 本文として残す部分だけにする（メニュー・ヘッダー・フッターなどを除く） */
export function extractMainText(html: string): string {
  const main =
    html.match(/<main\b[\s\S]*?<\/main\s*>/i)?.[0] ??
    html.match(/<article\b[\s\S]*?<\/article\s*>/i)?.[0] ??
    html;
  const cleaned = main
    .replace(/<(nav|header|footer|aside|form|noscript|svg|iframe)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(th|td)\b[^>]*>/gi, " ");
  return htmlToText(cleaned)
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** 読み取った本文が募集要項として使えるか */
export function looksLikeJobDescription(text: string): boolean {
  return text.length >= MIN_TEXT_LENGTH && JOB_KEYWORDS.some((k) => text.includes(k));
}

/** 大きさの上限までだけ読む */
async function readLimited(res: Response): Promise<Uint8Array> {
  if (!res.body) return new Uint8Array(await res.arrayBuffer()).subarray(0, MAX_BYTES);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  await reader.cancel().catch(() => undefined);
  const bytes = new Uint8Array(Math.min(total, MAX_BYTES));
  let offset = 0;
  for (const chunk of chunks) {
    const part = chunk.subarray(0, bytes.length - offset);
    bytes.set(part, offset);
    offset += part.length;
    if (offset >= bytes.length) break;
  }
  return bytes;
}

export async function fetchJobDescription(
  url: string,
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
): Promise<JobDescriptionResult> {
  if (!isFetchableUrl(url)) return { ok: false, reason: "blocked_url" };

  let res: Response;
  try {
    res = await fetchFn(url, {
      headers: {
        accept: "text/html,application/xhtml+xml;q=0.9,text/plain;q=0.8",
        "accept-language": "ja,en;q=0.5",
        "user-agent": "Mozilla/5.0 (compatible; JobHuntApp/1.0)",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return { ok: false, reason: "network" };
  }
  // リダイレクトした先も確かめる
  if (res.url && !isFetchableUrl(res.url)) return { ok: false, reason: "blocked_url" };
  if (!res.ok) return { ok: false, reason: "http_error" };

  const contentType = res.headers.get("content-type");
  if (contentType && !/text\/html|application\/xhtml|text\/plain/i.test(contentType)) {
    return { ok: false, reason: "not_html" };
  }

  let bytes: Uint8Array;
  try {
    bytes = await readLimited(res);
  } catch {
    return { ok: false, reason: "network" };
  }
  const html = decodeBytes(bytes, findCharset(contentType, bytes));
  const text = /text\/plain/i.test(contentType ?? "") ? html.trim() : extractMainText(html);
  if (!looksLikeJobDescription(text)) return { ok: false, reason: "too_short" };
  return { ok: true, text: text.slice(0, MAX_TEXT_LENGTH) };
}
