// 就活メールかどうかの仮ルール（docs/08-phases.md F3）。
// F5 で外部 AI の判定に置き換えるまでの間だけ使う。件名のキーワードと送信元のドメインで判定する。
// 取りこぼし（就活メールなのに保存されない）を減らす方に寄せ、ただし広告メールが混ざりすぎないよう、
// 「お得」「セール」などの宣伝の言葉が件名にあるときは除く。

/** 件名にあれば就活メールとみなす言葉 */
const SUBJECT_KEYWORDS = [
  "選考",
  "面接",
  "面談",
  "説明会",
  "エントリー",
  "インターン",
  "内定",
  "内々定",
  "採用",
  "新卒",
  "本選考",
  "書類",
  "エントリーシート",
  "ES",
  "適性検査",
  "Webテスト",
  "WEBテスト",
  "SPI",
  "玉手箱",
  "グループディスカッション",
  "マイページ",
  "リクルーター",
  "OB訪問",
  "OG訪問",
  "就活",
  "就職",
  "合否",
  "結果のご連絡",
  "ご案内",
];

/** 件名の言葉だけでは誤判定しやすいので、送信元とあわせて判定する言葉 */
const WEAK_SUBJECT_KEYWORDS = new Set(["ご案内", "書類", "採用"]);

/**
 * 就活サイト・採用管理システムのドメイン。ここからのメールは件名に関係なく就活メールとみなす。
 * （サブドメインも含む。例：job.mynavi.jp）
 */
const RECRUITING_DOMAINS = [
  "mynavi.jp",
  "rikunabi.com",
  "recruit.co.jp",
  "onecareer.jp",
  "gaishishukatsu.com",
  "unistyleinc.com",
  "offerbox.jp",
  "careerticket.jp",
  "labbase.jp",
  "type.jp",
  "doda.jp",
  "en-japan.com",
  "wantedly.com",
  "goodfind.jp",
  "i-webs.jp",
  "i-web.jpn.com",
  "snar.jp",
  "hrmos.co",
  "herp.cloud",
  "talentbook.jp",
  "axol.jp",
  "e2r.jp",
  "shl.ne.jp",
  "spi.co.jp",
  "jposting.net",
];

/** 宣伝メールに多い言葉。件名にあれば（送信元が採用システムでも）除く */
const PROMOTION_KEYWORDS = [
  "セール",
  "クーポン",
  "ポイント還元",
  "お得",
  "キャンペーン",
  "限定価格",
];

export interface ClassifyInput {
  subject: string;
  fromAddress: string;
}

function domainOf(address: string): string {
  return address.slice(address.lastIndexOf("@") + 1).toLowerCase();
}

function isRecruitingDomain(address: string): boolean {
  const domain = domainOf(address);
  return RECRUITING_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));
}

/** 英字の言葉（ES・SPI など）は単語の一部（"TEST" の中の "ES" など）に当たらないようにする */
function includesKeyword(subject: string, keyword: string): boolean {
  if (/^[A-Za-z]+$/.test(keyword)) {
    return new RegExp(`(^|[^A-Za-z])${keyword}([^A-Za-z]|$)`).test(subject);
  }
  return subject.includes(keyword);
}

/** 就活メールか（仮ルール） */
export function isJobHuntingEmail({ subject, fromAddress }: ClassifyInput): boolean {
  // 全角英数字を半角にそろえる（「ＥＳ」「ＳＰＩ」なども拾うため）
  const normalized = subject.normalize("NFKC");
  if (PROMOTION_KEYWORDS.some((k) => normalized.includes(k))) return false;
  if (isRecruitingDomain(fromAddress)) return true;

  const hits = SUBJECT_KEYWORDS.filter((k) => includesKeyword(normalized, k));
  // 「ご案内」「書類」「採用」だけでは弱い（通販やお知らせにも出てくる）ので、ほかの言葉と一緒のときだけ
  return hits.some((k) => !WEAK_SUBJECT_KEYWORDS.has(k)) || hits.length >= 2;
}
