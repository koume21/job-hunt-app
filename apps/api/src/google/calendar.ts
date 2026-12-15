// Google カレンダー API（calendar.events）を fetch で直接呼ぶ（docs/03-tech-stack.md：googleapis は Workers で動かない部分があるため）。
// 予定は本人の「メインのカレンダー（primary）」に作る。DB・Cloudflare には依存しない。
import type { ScheduleKind } from "@job-hunt/shared";

const CALENDAR_API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const TIME_ZONE = "Asia/Tokyo";
const TIMEOUT_MS = 15_000;

/** カレンダー API がエラーを返した */
export class CalendarApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "CalendarApiError";
  }
}

/** 予定から作るカレンダーの予定に使う内容 */
export interface CalendarScheduleSource {
  id: string;
  title: string;
  kind: ScheduleKind;
  startsAt: Date;
  companyName: string | null;
  emailSubject: string | null;
}

export interface CalendarEventBody {
  summary: string;
  description: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  extendedProperties: { private: { jobHuntScheduleId: string } };
}

const KIND_PREFIX: Record<ScheduleKind, string> = {
  deadline: "【締切】",
  selection: "【選考】",
  event: "【イベント】",
  other: "",
};

/** 締切以外は 1 時間の予定にする（締切はその時刻ちょうどの予定） */
const DEFAULT_DURATION_MS = 60 * 60 * 1000;

/** カレンダーに作る予定の中身。タイトルは「【締切】企業名：内容」 */
export function buildCalendarEvent(source: CalendarScheduleSource): CalendarEventBody {
  const company = source.companyName ? `${source.companyName}：` : "";
  const end =
    source.kind === "deadline"
      ? source.startsAt
      : new Date(source.startsAt.getTime() + DEFAULT_DURATION_MS);
  const description = [
    "就活まとめから登録した予定です。",
    source.emailSubject ? `元のメール：${source.emailSubject}` : null,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    summary: `${KIND_PREFIX[source.kind]}${company}${source.title}`,
    description,
    start: { dateTime: source.startsAt.toISOString(), timeZone: TIME_ZONE },
    end: { dateTime: end.toISOString(), timeZone: TIME_ZONE },
    // どの予定から作ったかを残す（本人には見えない）
    extendedProperties: { private: { jobHuntScheduleId: source.id } },
  };
}

/** routes が使うカレンダーの操作（テストでは偽物に差し替える） */
export interface CalendarApi {
  /** 予定を作り、カレンダー側の ID を返す */
  insertEvent(event: CalendarEventBody): Promise<string>;
  /** 予定を書き換える。カレンダー側で消されていたら false */
  patchEvent(eventId: string, event: CalendarEventBody): Promise<boolean>;
  /** 予定を消す。もう消えていても成功とする */
  deleteEvent(eventId: string): Promise<void>;
}

export class CalendarClient implements CalendarApi {
  constructor(
    private readonly accessToken: string,
    // fetch をそのまま入れて this.fetchFn() と呼ぶと、Workers では "Illegal invocation" になるため包む
    private readonly fetchFn: typeof fetch = (input, init) => fetch(input, init),
  ) {}

  private async request(method: string, path: string, body?: unknown): Promise<Response> {
    try {
      return await this.fetchFn(`${CALENDAR_API}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${this.accessToken}`,
          ...(body ? { "content-type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      throw new CalendarApiError(0, `Google カレンダーに接続できませんでした: ${String(err)}`);
    }
  }

  private static async fail(res: Response): Promise<never> {
    const text = await res.text().catch(() => "");
    throw new CalendarApiError(
      res.status,
      `Google カレンダーが ${res.status} を返しました: ${text.slice(0, 200)}`,
    );
  }

  async insertEvent(event: CalendarEventBody): Promise<string> {
    const res = await this.request("POST", "", event);
    if (!res.ok) return CalendarClient.fail(res);
    const created = (await res.json()) as { id?: string };
    if (!created.id) throw new CalendarApiError(res.status, "予定の ID が返ってきませんでした");
    return created.id;
  }

  async patchEvent(eventId: string, event: CalendarEventBody): Promise<boolean> {
    const res = await this.request("PATCH", `/${encodeURIComponent(eventId)}`, event);
    if (res.status === 404 || res.status === 410) return false;
    if (!res.ok) return CalendarClient.fail(res);
    return true;
  }

  async deleteEvent(eventId: string): Promise<void> {
    const res = await this.request("DELETE", `/${encodeURIComponent(eventId)}`);
    // 404・410：本人がカレンダーで先に消していた
    if (res.ok || res.status === 404 || res.status === 410) return;
    await CalendarClient.fail(res);
  }
}
