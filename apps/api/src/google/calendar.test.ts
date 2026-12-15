import { describe, expect, it, vi } from "vitest";
import { CalendarApiError, CalendarClient, buildCalendarEvent } from "./calendar";

const source = {
  id: "s1",
  title: "エントリーシート提出",
  kind: "deadline" as const,
  startsAt: new Date("2026-12-20T14:59:00Z"),
  companyName: "千歳化学",
  emailSubject: "ES 提出のお願い",
};

describe("buildCalendarEvent", () => {
  it("締切は「【締切】企業名：内容」で、その時刻ちょうどの予定", () => {
    const event = buildCalendarEvent(source);
    expect(event.summary).toBe("【締切】千歳化学：エントリーシート提出");
    expect(event.start).toEqual({ dateTime: "2026-12-20T14:59:00.000Z", timeZone: "Asia/Tokyo" });
    expect(event.end).toEqual(event.start);
    expect(event.description).toContain("元のメール：ES 提出のお願い");
    expect(event.extendedProperties.private.jobHuntScheduleId).toBe("s1");
  });

  it("締切以外は 1 時間。企業・元のメールがなければ付けない", () => {
    const event = buildCalendarEvent({
      ...source,
      kind: "other",
      companyName: null,
      emailSubject: null,
    });
    expect(event.summary).toBe("エントリーシート提出");
    expect(event.end.dateTime).toBe("2026-12-20T15:59:00.000Z");
    expect(event.description).not.toContain("元のメール");
  });
});

function reply(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

describe("CalendarClient", () => {
  const event = buildCalendarEvent(source);

  it("予定を作って ID を返す（トークンは Authorization ヘッダー）", async () => {
    const fetchFn = vi.fn(async () => reply(200, { id: "ev1" }));
    await expect(new CalendarClient("tok", fetchFn).insertEvent(event)).resolves.toBe("ev1");
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://www.googleapis.com/calendar/v3/calendars/primary/events");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer tok");
  });

  it("書き換え：消されていた（404・410）なら false", async () => {
    const client = (status: number) =>
      new CalendarClient(
        "tok",
        vi.fn(async () => reply(status, {})),
      );
    await expect(client(200).patchEvent("ev1", event)).resolves.toBe(true);
    await expect(client(404).patchEvent("ev1", event)).resolves.toBe(false);
    await expect(client(410).patchEvent("ev1", event)).resolves.toBe(false);
    await expect(client(403).patchEvent("ev1", event)).rejects.toBeInstanceOf(CalendarApiError);
  });

  it("削除：もう消えていても成功、それ以外のエラーは CalendarApiError", async () => {
    const client = (status: number) =>
      new CalendarClient(
        "tok",
        vi.fn(async () => reply(status)),
      );
    await expect(client(204).deleteEvent("ev1")).resolves.toBeUndefined();
    await expect(client(410).deleteEvent("ev1")).resolves.toBeUndefined();
    await expect(client(500).deleteEvent("ev1")).rejects.toMatchObject({ status: 500 });
  });
});
