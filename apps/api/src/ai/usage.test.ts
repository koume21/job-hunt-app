import { describe, expect, it } from "vitest";
import { decideAiAllowance, parseLimit, usageDay } from "./usage";

const limits = { emailsPerUser: 300, callsTotal: 1000 };

describe("decideAiAllowance", () => {
  it("上限まで余裕があれば、もともとの数だけ読める", () => {
    expect(
      decideAiAllowance({ limits, userEmailsToday: 10, totalCallsToday: 5, maxMessages: 30 }),
    ).toEqual({ ok: true, maxMessages: 30 });
  });

  it("1 人の残りが少なければ、残りの数だけ読む", () => {
    expect(
      decideAiAllowance({ limits, userEmailsToday: 290, totalCallsToday: 5, maxMessages: 30 }),
    ).toEqual({ ok: true, maxMessages: 10 });
  });

  it("1 人の上限・全体の上限に達したら止める", () => {
    expect(
      decideAiAllowance({ limits, userEmailsToday: 300, totalCallsToday: 5, maxMessages: 30 }),
    ).toEqual({ ok: false, reason: "user_limit" });
    expect(
      decideAiAllowance({ limits, userEmailsToday: 0, totalCallsToday: 1000, maxMessages: 30 }),
    ).toEqual({ ok: false, reason: "total_limit" });
  });
});

describe("parseLimit", () => {
  it("正の整数だけを受け付け、ほかは初期値", () => {
    expect(parseLimit("500", 300)).toBe(500);
    expect(parseLimit("", 300)).toBe(300);
    expect(parseLimit("0", 300)).toBe(300);
    expect(parseLimit("1.5", 300)).toBe(300);
    expect(parseLimit(undefined, 300)).toBe(300);
  });
});

describe("usageDay", () => {
  it("日本時間の日付で数える（UTC 15 時に日付が変わる）", () => {
    expect(usageDay(new Date("2026-12-15T14:59:00Z"))).toBe("2026-12-15");
    expect(usageDay(new Date("2026-12-15T15:00:00Z"))).toBe("2026-12-16");
  });
});
