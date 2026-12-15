import { describe, expect, it } from "vitest";
import { companyKey, matchCompany } from "./company-match";

const companies = [
  { id: "1", name: "千歳化学" },
  { id: "2", name: "株式会社 青葉商事" },
  { id: "3", name: "ABC Corporation" },
];

describe("matchCompany", () => {
  it.each([
    ["株式会社千歳化学", "1"],
    ["千歳化学株式会社", "1"],
    ["(株)千歳化学", "1"],
    ["㈱千歳化学", "1"],
    ["青葉商事", "2"],
    ["ＡＢＣ　ｃｏｒｐｏｒａｔｉｏｎ", "3"],
    ["abc", "3"],
  ])("%s → 企業 %s", (name, id) => {
    expect(matchCompany(name, companies)?.id).toBe(id);
  });

  it("違う企業・空・null は見つからない", () => {
    expect(matchCompany("千歳化学工業", companies)).toBeNull();
    expect(matchCompany("株式会社", companies)).toBeNull();
    expect(matchCompany(null, companies)).toBeNull();
  });

  it("companyKey は会社の種類と空白を取り除く", () => {
    expect(companyKey(" 株式会社　北斗・システム ")).toBe("北斗システム");
  });
});
