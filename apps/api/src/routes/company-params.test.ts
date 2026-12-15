import { describe, expect, it } from "vitest";
import {
  JOB_DESCRIPTION_MAX,
  normalizeCompanyName,
  parseCompanyCreate,
  parseCompanyUpdate,
  parseRecruitUrl,
  parseStatusFilter,
  sortCompanies,
} from "./company-params";

describe("normalizeCompanyName", () => {
  it("全角英数字・空白をそろえ、前後の空白を消す", () => {
    expect(normalizeCompanyName("　ＡＢＣ　商事  ")).toBe("ABC 商事");
  });
});

describe("parseRecruitUrl", () => {
  it("http・https の URL を受け付け、空は null", () => {
    expect(parseRecruitUrl("https://example.com/recruit")).toEqual({
      ok: true,
      value: "https://example.com/recruit",
    });
    expect(parseRecruitUrl("  ")).toEqual({ ok: true, value: null });
    expect(parseRecruitUrl(undefined)).toEqual({ ok: true, value: null });
  });

  it.each(["example.com", "javascript:alert(1)", "ftp://example.com", 1])(
    "%s は受け付けない",
    (v) => {
      expect(parseRecruitUrl(v).ok).toBe(false);
    },
  );
});

describe("parseCompanyCreate", () => {
  it("企業名と URL を読む", () => {
    expect(parseCompanyCreate({ name: " 千歳化学 ", recruitUrl: "https://a.example/" })).toEqual({
      ok: true,
      value: { name: "千歳化学", recruitUrl: "https://a.example/" },
    });
  });

  it.each([
    null,
    {},
    { name: "" },
    { name: "  " },
    { name: "a".repeat(101) },
    { name: "a", recruitUrl: "x" },
  ])("おかしい本文はエラー：%o", (body) => {
    expect(parseCompanyCreate(body).ok).toBe(false);
  });
});

describe("parseCompanyUpdate", () => {
  it("送られた項目だけを読む。募集要項は空なら null", () => {
    expect(parseCompanyUpdate({ status: "interview" })).toEqual({
      ok: true,
      value: { status: "interview" },
    });
    expect(parseCompanyUpdate({ jobDescription: "  " })).toEqual({
      ok: true,
      value: { jobDescription: null },
    });
    expect(parseCompanyUpdate({ recruitUrl: null, name: "Ａ社" })).toEqual({
      ok: true,
      value: { recruitUrl: null, name: "A社" },
    });
  });

  it.each([
    {},
    { status: "unknown" },
    { jobDescription: 1 },
    { jobDescription: "a".repeat(JOB_DESCRIPTION_MAX + 1) },
    { name: "" },
  ])("おかしい本文はエラー：%o", (body) => {
    expect(parseCompanyUpdate(body).ok).toBe(false);
  });
});

describe("parseStatusFilter", () => {
  it("決めた値だけを受け付ける", () => {
    expect(parseStatusFilter(undefined)).toEqual({ ok: true, value: null });
    expect(parseStatusFilter("offer")).toEqual({ ok: true, value: "offer" });
    expect(parseStatusFilter("x").ok).toBe(false);
  });
});

describe("sortCompanies", () => {
  it("次の予定が近い順、予定がなければ登録の新しい順", () => {
    const items = [
      { id: "none-old", nextSchedule: null, createdAt: new Date("2026-12-01") },
      { id: "late", nextSchedule: { startsAt: "2026-12-20T00:00:00.000Z" }, createdAt: new Date() },
      { id: "none-new", nextSchedule: null, createdAt: new Date("2026-12-05") },
      { id: "soon", nextSchedule: { startsAt: "2026-12-16T00:00:00.000Z" }, createdAt: new Date() },
    ];
    expect(sortCompanies(items).map((i) => i.id)).toEqual(["soon", "late", "none-new", "none-old"]);
  });
});
