// Gmail REST API を fetch で直接呼ぶ（docs/03-tech-stack.md：googleapis は Workers で動かない部分があるため）。
// 使うのは読み取りだけ（gmail.readonly）。
import type { GmailMessage } from "./message";

const GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me";

/** Gmail API がエラーを返した（status で中身を見分ける。404 は「ない」「古すぎる」） */
export class GmailApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "GmailApiError";
  }
}

export interface GmailProfile {
  emailAddress: string;
  historyId: string;
}

export interface GmailHistoryPage {
  history?: {
    id: string;
    messagesAdded?: { message: { id: string; labelIds?: string[] } }[];
  }[];
  nextPageToken?: string;
  /** メールボックスの今の取得位置 */
  historyId: string;
}

export interface GmailMessageListPage {
  messages?: { id: string; threadId?: string }[];
  nextPageToken?: string;
}

/** sync.ts が使う Gmail の操作（テストでは偽物に差し替える） */
export interface GmailApi {
  getProfile(): Promise<GmailProfile>;
  listHistory(startHistoryId: string, pageToken?: string): Promise<GmailHistoryPage>;
  listMessages(query: string, maxResults: number): Promise<GmailMessageListPage>;
  getMessage(id: string): Promise<GmailMessage>;
}

export class GmailClient implements GmailApi {
  constructor(
    private readonly accessToken: string,
    // fetch をそのまま入れて this.fetchFn() と呼ぶと、Workers では "Illegal invocation" になるため包む
    private readonly fetchFn: typeof fetch = (input, init) => fetch(input, init),
  ) {}

  private async get<T>(path: string, params: Record<string, string | undefined> = {}): Promise<T> {
    const url = new URL(`${GMAIL_API}${path}`);
    for (const [name, value] of Object.entries(params)) {
      if (value !== undefined) url.searchParams.set(name, value);
    }
    let res: Response;
    try {
      res = await this.fetchFn(url, {
        headers: { authorization: `Bearer ${this.accessToken}`, accept: "application/json" },
      });
    } catch (err) {
      throw new GmailApiError(0, `Gmail に接続できませんでした: ${String(err)}`);
    }
    if (!res.ok) {
      // 本文にメールの中身は入らないが、念のため長さを絞ってログに出す
      const detail = (await res.text().catch(() => "")).slice(0, 200);
      throw new GmailApiError(
        res.status,
        `Gmail API ${path} が ${res.status} を返しました ${detail}`,
      );
    }
    return (await res.json()) as T;
  }

  getProfile() {
    return this.get<GmailProfile>("/profile");
  }

  /** startHistoryId より後に追加されたメッセージ（古い順） */
  listHistory(startHistoryId: string, pageToken?: string) {
    return this.get<GmailHistoryPage>("/history", {
      startHistoryId,
      historyTypes: "messageAdded",
      maxResults: "500",
      pageToken,
    });
  }

  /** 検索条件に合うメッセージの ID（新しい順）。迷惑メール・ゴミ箱は含まれない */
  listMessages(query: string, maxResults: number) {
    return this.get<GmailMessageListPage>("/messages", {
      q: query,
      maxResults: String(maxResults),
    });
  }

  getMessage(id: string) {
    return this.get<GmailMessage>(`/messages/${encodeURIComponent(id)}`, { format: "full" });
  }
}
