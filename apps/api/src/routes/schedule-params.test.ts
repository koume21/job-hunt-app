import { describe, expect, it } from "vitest";
import {
  parseDateTime,
  parseScheduleCreate,
  parseScheduleListQuery,
  parseScheduleUpdate,
} from "./schedule-params";

const UUID = "0b8e5a7e-3f7c-4a5e-9a51-6c1f2d3e4b5a";

describe("parseDateTime", () => {
  it("タイムゾーン付きの ISO 8601 だけを読む", () => {
    expect(parseDateTime("2026-12-20T14:00+09:00")).toEqual(new Date("2026-12-20T05:00:00Z"));
    expect(parseDateTime("2026-12-20T05:00:00.000Z")).toEqual(new Date("2026-12-20T05:00:00Z"));
    expect(parseDateTime("2026-12-20T14:00")).toBeNull(); // タイムゾーンなし
    expect(parseDateTime("2026-12-20")).toBeNull();
    expect(parseDateTime("2026-13-40T00:00Z")).toBeNull();
    expect(parseDateTime(123)).toBeNull();
  });
});

describe("parseScheduleListQuery", () => {
  it("何もなければ絞り込まない", () => {
    expect(parseScheduleListQuery({})).toEqual({
      ok: true,
      value: { status: null, companyId: null, from: null, to: null },
    });
  });

  it("状態・企業・期間で絞り込む", () => {
    const parsed = parseScheduleListQuery({
      status: "pending",
      companyId: UUID,
      from: "2026-12-01T00:00:00+09:00",
      to: "2026-12-31T23:59:59+09:00",
    });
    expect(parsed).toMatchObject({ ok: true, value: { status: "pending", companyId: UUID } });
  });

  it("おかしい値は 400 にする", () => {
    expect(parseScheduleListQuery({ status: "dismissed" }).ok).toBe(false);
    expect(parseScheduleListQuery({ companyId: "x" }).ok).toBe(false);
    expect(parseScheduleListQuery({ from: "昨日" }).ok).toBe(false);
  });
});

describe("parseScheduleCreate", () => {
  const body = {
    title: "  一次面接 ",
    kind: "selection",
    startsAt: "2026-12-20T14:00:00+09:00",
  };

  it("内容の空白を整え、企業は任意", () => {
    expect(parseScheduleCreate(body)).toEqual({
      ok: true,
      value: {
        title: "一次面接",
        kind: "selection",
        startsAt: new Date("2026-12-20T05:00:00Z"),
        companyId: null,
      },
    });
    expect(parseScheduleCreate({ ...body, companyId: UUID })).toMatchObject({
      value: { companyId: UUID },
    });
  });

  it.each([
    ["内容が空", { ...body, title: " " }],
    ["内容が長すぎる", { ...body, title: "あ".repeat(101) }],
    ["種類が違う", { ...body, kind: "meeting" }],
    ["日時がない", { ...body, startsAt: undefined }],
    ["企業 ID の形が違う", { ...body, companyId: "abc" }],
    ["オブジェクトでない", [body]],
  ])("%s はエラー", (_, input) => {
    expect(parseScheduleCreate(input).ok).toBe(false);
  });
});

describe("parseScheduleUpdate", () => {
  it("送った項目だけを読み、企業は null で外せる", () => {
    expect(parseScheduleUpdate({ title: "二次面接", companyId: null })).toEqual({
      ok: true,
      value: { title: "二次面接", companyId: null },
    });
  });

  it("何もなければ・おかしい値ならエラー", () => {
    expect(parseScheduleUpdate({}).ok).toBe(false);
    expect(parseScheduleUpdate({ kind: "x" }).ok).toBe(false);
    expect(parseScheduleUpdate({ startsAt: "明日" }).ok).toBe(false);
  });
});
