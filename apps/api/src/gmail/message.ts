// Gmail API のメッセージ（users.messages.get の format=full）を、保存しやすい形に直す。
// DB・Cloudflare には依存しない（テストしやすくするため）。
//
// Gmail API の payload は MIME の入れ子をそのまま JSON にしたもの。
// - 各パートの body.data は base64url。転送エンコード（base64・quoted-printable）は外してあるが、
//   文字コードは元のまま（日本の就活メールは ISO-2022-JP や Shift_JIS のこともある）なので、Content-Type の charset で直す
// - text/plain があればそれを使い、なければ text/html をテキストに直す
//   （HTML をそのまま画面に出すと、メールに仕込まれたスクリプトが動く危険があるため。docs/07-api.md の F3 の決定）

/** Gmail API の MessagePart（必要なところだけ） */
export interface GmailMessagePart {
  mimeType?: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { size?: number; data?: string; attachmentId?: string };
  parts?: GmailMessagePart[];
}

/** Gmail API の Message（必要なところだけ） */
export interface GmailMessage {
  id: string;
  threadId?: string;
  labelIds?: string[];
  snippet?: string;
  historyId?: string;
  /** 受信日時（UNIX ミリ秒の文字列） */
  internalDate?: string;
  payload?: GmailMessagePart;
}

/** 保存用に取り出したメール */
export interface ParsedEmail {
  gmailMessageId: string;
  subject: string;
  fromName: string | null;
  fromAddress: string;
  receivedAt: Date;
  /** 本文（テキスト）。暗号化は呼び出す側で行う */
  body: string;
}

/** 取り込まないラベル（送信済み・下書き・迷惑メール・ゴミ箱・チャット） */
const SKIP_LABELS = new Set(["SENT", "DRAFT", "SPAM", "TRASH", "CHAT"]);

/** 取り込む対象のメッセージか（自分が送ったもの・迷惑メールなどは除く） */
export function isIncomingMessage(message: Pick<GmailMessage, "labelIds">): boolean {
  return !(message.labelIds ?? []).some((label) => SKIP_LABELS.has(label));
}

// ---------------------------------------------------------------------------
// 文字コード
// ---------------------------------------------------------------------------

/** base64url（Gmail API の body.data）をバイト列に */
export function base64UrlToBytes(data: string): Uint8Array {
  const base64 = data.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, "");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** charset を指定してデコードする。知らない charset なら UTF-8 として読む */
export function decodeBytes(bytes: Uint8Array, charset: string | undefined): string {
  const label = (charset ?? "utf-8").trim().toLowerCase();
  try {
    return new TextDecoder(label).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

/** Content-Type ヘッダーから charset を取り出す（例："text/plain; charset=ISO-2022-JP"） */
function charsetOf(part: GmailMessagePart): string | undefined {
  const contentType = headerValue(part.headers, "Content-Type");
  const match = contentType?.match(/charset\s*=\s*"?([^";\s]+)"?/i);
  return match?.[1];
}

/**
 * ヘッダーの「エンコードされた単語」（RFC 2047。例：=?ISO-2022-JP?B?...?=）を直す。
 * Gmail API は普通は直した値を返すが、壊れたメールでは残っていることがあるため念のため行う。
 */
export function decodeMimeWords(value: string): string {
  // 隣り合うエンコードされた単語の間の空白は無視する（RFC 2047 6.2）
  const joined = value.replace(/(\?=)\s+(=\?)/g, "$1$2");
  return joined.replace(
    /=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g,
    (whole, charset: string, encoding: string, text: string) => {
      try {
        let bytes: Uint8Array;
        if (encoding.toUpperCase() === "B") {
          bytes = base64UrlToBytes(text);
        } else {
          const qp = text
            .replace(/_/g, " ")
            .replace(/=([0-9A-Fa-f]{2})/g, (_m, hex: string) =>
              String.fromCharCode(parseInt(hex, 16)),
            );
          bytes = Uint8Array.from(qp, (c) => c.charCodeAt(0));
        }
        return decodeBytes(bytes, charset);
      } catch {
        return whole;
      }
    },
  );
}

// ---------------------------------------------------------------------------
// ヘッダー
// ---------------------------------------------------------------------------

function headerValue(headers: GmailMessagePart["headers"], name: string): string | undefined {
  const lower = name.toLowerCase();
  return headers?.find((h) => h.name.toLowerCase() === lower)?.value;
}

/** From ヘッダーを名前とアドレスに分ける（例：'"株式会社サンプル 採用担当" <saiyo@example.co.jp>'） */
export function parseFrom(value: string | undefined): { name: string | null; address: string } {
  const decoded = decodeMimeWords(value ?? "").trim();
  const angle = decoded.match(/^(.*?)<([^<>]+)>\s*$/);
  if (angle) {
    const name = angle[1]
      .trim()
      .replace(/^"(.*)"$/, "$1")
      .replace(/\\"/g, '"')
      .trim();
    return { name: name || null, address: angle[2].trim() };
  }
  // 名前なし（アドレスだけ）。古い書き方の "addr (名前)" にも対応する
  const paren = decoded.match(/^([^\s()]+@[^\s()]+)\s*\((.*)\)\s*$/);
  if (paren) {
    return { name: paren[2].trim() || null, address: paren[1] };
  }
  return { name: null, address: decoded };
}

// ---------------------------------------------------------------------------
// 本文
// ---------------------------------------------------------------------------

/** 添付ファイルではない、指定した種類のパートを（入れ子をたどって）最初に見つかったものから返す */
function findPart(part: GmailMessagePart, mimeType: string): GmailMessagePart | undefined {
  const isAttachment =
    Boolean(part.filename) ||
    /^\s*attachment/i.test(headerValue(part.headers, "Content-Disposition") ?? "");
  if (part.mimeType?.toLowerCase() === mimeType && part.body?.data && !isAttachment) {
    return part;
  }
  for (const child of part.parts ?? []) {
    const found = findPart(child, mimeType);
    if (found) return found;
  }
  return undefined;
}

function decodePart(part: GmailMessagePart): string {
  return decodeBytes(base64UrlToBytes(part.body?.data ?? ""), charsetOf(part));
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  copy: "©",
  reg: "®",
  yen: "¥",
  hellip: "…",
  mdash: "—",
  ndash: "–",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, entity: string) => {
    if (entity[0] === "#") {
      const code =
        entity[1] === "x" || entity[1] === "X"
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
      try {
        return String.fromCodePoint(code);
      } catch {
        return whole;
      }
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? whole;
  });
}

/**
 * HTML をテキストに直す（表示はテキストとして行うので、タグは残さない）。
 * リンクは「文字 (URL)」の形で残し、画面でクリックできるようにする。
 */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<(head|style|script|title)\b[\s\S]*?<\/\1\s*>/gi, "")
      .replace(
        /<a\b[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a\s*>/gi,
        (_m, href: string, label: string) => {
          const text = label.replace(/<[^>]+>/g, "").trim();
          if (!/^https?:/i.test(href)) return text;
          return text && text !== href ? `${text} (${href})` : href;
        },
      )
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|tr|li|h[1-6]|table|blockquote)\s*>/gi, "\n")
      .replace(/<li\b[^>]*>/gi, "・")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** 本文をテキストで返す。text/plain がなければ HTML から作る。どちらもなければ snippet */
export function extractBody(message: GmailMessage): string {
  const payload = message.payload;
  if (payload) {
    const plain = findPart(payload, "text/plain");
    if (plain) return decodePart(plain).replace(/\r\n/g, "\n").trim();
    const html = findPart(payload, "text/html");
    if (html) return htmlToText(decodePart(html));
  }
  return decodeEntities(message.snippet ?? "");
}

/** Gmail API のメッセージを保存用の形に直す */
export function parseGmailMessage(message: GmailMessage): ParsedEmail {
  const headers = message.payload?.headers;
  const from = parseFrom(headerValue(headers, "From"));
  const internalDate = Number(message.internalDate);
  const dateHeader = headerValue(headers, "Date");
  const receivedAt =
    Number.isFinite(internalDate) && internalDate > 0
      ? new Date(internalDate)
      : dateHeader && !Number.isNaN(Date.parse(dateHeader))
        ? new Date(dateHeader)
        : new Date();

  return {
    gmailMessageId: message.id,
    subject: decodeMimeWords(headerValue(headers, "Subject") ?? "").trim() || "（件名なし）",
    fromName: from.name,
    fromAddress: from.address,
    receivedAt,
    body: extractBody(message),
  };
}
