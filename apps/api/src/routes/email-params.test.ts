import { describe, expect, it } from "vitest";
import {
  DEFAULT_LIMIT,
  decodeCursor,
  encodeCursor,
  makePreview,
  PREVIEW_LENGTH,
  parseEmailListQuery,
  parseEmailUpdate,
} from "./email-params";

const ID = "3f1c2b6e-8d7a-4c1e-9b2f-0a1b2c3d4e5f";

describe("cursor", () => {
  it("作った cursor を読み戻せる（URL にそのまま入る文字だけ）", () => {
    const cursor = { receivedAt: new Date("2026-12-10T01:02:03.456Z"), id: ID };
    const text = encodeCursor(cursor);
    expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeCursor(text)).toEqual(cursor);
  });

  it("壊れた cursor は null", () => {
    expect(decodeCursor("!!!")).toBeNull();
    expect(decodeCursor(btoa("not-a-date|" + ID))).toBeNull();
    expect(decodeCursor(btoa("2026-12-10T00:00:00.000Z|not-uuid"))).toBeNull();
    expect(decodeCursor(btoa(`2026-12-10T00:00:00.000Z|${ID}|x`))).toBeNull();
  });
});

describe("parseEmailListQuery", () => {
  it("何もなければ初期値", () => {
    expect(parseEmailListQuery({})).toEqual({
      ok: true,
      value: { limit: DEFAULT_LIMIT, cursor: null, companyId: null, unreadOnly: false },
    });
  });

  it("limit・cursor・companyId・unread を読む", () => {
    const cursor = { receivedAt: new Date("2026-12-10T00:00:00.000Z"), id: ID };
    expect(
      parseEmailListQuery({
        limit: "10",
        cursor: encodeCursor(cursor),
        companyId: ID,
        unread: "true",
      }),
    ).toEqual({ ok: true, value: { limit: 10, cursor, companyId: ID, unreadOnly: true } });
  });

  it.each([
    { limit: "0" },
    { limit: "101" },
    { limit: "1.5" },
    { limit: "abc" },
    { limit: ["1", "2"] },
    { cursor: "broken" },
    { companyId: "1" },
    { unread: "yes" },
  ])("おかしい値はエラー：%o", (query) => {
    expect(parseEmailListQuery(query).ok).toBe(false);
  });
});

describe("parseEmailUpdate", () => {
  it("isRead と companyId（null で外す）を読む", () => {
    expect(parseEmailUpdate({ isRead: false })).toEqual({ ok: true, value: { isRead: false } });
    expect(parseEmailUpdate({ companyId: null })).toEqual({
      ok: true,
      value: { companyId: null },
    });
    expect(parseEmailUpdate({ isRead: true, companyId: ID, other: 1 })).toEqual({
      ok: true,
      value: { isRead: true, companyId: ID },
    });
  });

  it.each([null, [], "x", {}, { isRead: "true" }, { companyId: "abc" }, { other: 1 }])(
    "おかしい本文はエラー：%o",
    (body) => {
      expect(parseEmailUpdate(body).ok).toBe(false);
    },
  );
});

describe("makePreview", () => {
  it("改行・空白をまとめる", () => {
    expect(makePreview("  山田様\n\n  一次面接の\tご案内です。 ")).toBe(
      "山田様 一次面接の ご案内です。",
    );
  });

  it("長いときは文字数で切って … を付ける（絵文字を途中で切らない）", () => {
    const body = "😀".repeat(PREVIEW_LENGTH + 5);
    expect(makePreview(body)).toBe(`${"😀".repeat(PREVIEW_LENGTH)}…`);
    expect(makePreview("あ".repeat(PREVIEW_LENGTH))).toBe("あ".repeat(PREVIEW_LENGTH));
  });
});
