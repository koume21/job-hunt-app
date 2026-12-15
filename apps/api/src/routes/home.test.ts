import { describe, expect, it } from "vitest";
import { startOfJstDay } from "./home";

describe("startOfJstDay", () => {
  it("日本時間の今日の 0 時（UTC では前日の 15 時）", () => {
    expect(startOfJstDay(new Date("2026-12-15T03:00:00Z"))).toEqual(
      new Date("2026-12-14T15:00:00Z"),
    );
  });

  it("UTC ではまだ前日でも、日本時間で日付が変わっていれば今日", () => {
    // 日本時間 12/16 00:30
    expect(startOfJstDay(new Date("2026-12-15T15:30:00Z"))).toEqual(
      new Date("2026-12-15T15:00:00Z"),
    );
  });
});
