import { describe, expect, it } from "vitest";
import { isJobHuntingEmail } from "./classify";

const from = "info@example.com";

describe("isJobHuntingEmail", () => {
  it.each([
    "【株式会社サンプル】一次面接のご案内",
    "2028年卒 会社説明会のお知らせ",
    "本選考エントリー受付開始",
    "夏季インターンシップ選考結果のご連絡",
    "ＥＳ提出のお願い",
    "SPI受検のお願い",
    "内々定のご連絡",
  ])("件名「%s」は就活メール", (subject) => {
    expect(isJobHuntingEmail({ subject, fromAddress: from })).toBe(true);
  });

  it.each([
    "ご注文の商品を発送しました",
    "新商品のご案内",
    "書類の電子交付について",
    "TESTS passed",
    "今週のニュースレター",
  ])("件名「%s」は就活メールではない", (subject) => {
    expect(isJobHuntingEmail({ subject, fromAddress: from })).toBe(false);
  });

  it("弱い言葉も 2 つそろえば就活メール", () => {
    expect(isJobHuntingEmail({ subject: "採用書類のご案内", fromAddress: from })).toBe(true);
  });

  it("就活サイト・採用システムからのメールは件名に関係なく就活メール（サブドメインも）", () => {
    expect(isJobHuntingEmail({ subject: "新着情報", fromAddress: "no-reply@job.mynavi.jp" })).toBe(
      true,
    );
    expect(isJobHuntingEmail({ subject: "お知らせ", fromAddress: "noreply@onecareer.jp" })).toBe(
      true,
    );
    // ドメインの一部が同じだけの別サイトは対象外
    expect(isJobHuntingEmail({ subject: "お知らせ", fromAddress: "a@notmynavi.jp" })).toBe(false);
  });

  it("宣伝の言葉があれば除く", () => {
    expect(
      isJobHuntingEmail({ subject: "就活生限定クーポン配布中", fromAddress: "a@shop.example" }),
    ).toBe(false);
  });
});
