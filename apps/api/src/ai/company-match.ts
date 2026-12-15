// AI が見つけた企業名を、登録済みの企業に結びつける（docs/08-phases.md F5）。
// 「株式会社千歳化学」と「千歳化学」、「（株）」「㈱」などの書き方の違いは同じ企業とみなす。

/** 会社の種類を表す言葉（比べるときは取り除く） */
const CORPORATE_TERMS = [
  "株式会社",
  "有限会社",
  "合同会社",
  "合資会社",
  "合名会社",
  "一般社団法人",
  "公益社団法人",
  "一般財団法人",
  "公益財団法人",
  "独立行政法人",
  "(株)",
  "(有)",
  "(同)",
  "co.,ltd.",
  "co., ltd.",
  "co.ltd.",
  "inc.",
  "inc",
  "corporation",
  "corp.",
  "ltd.",
  "グループ",
];

/** 比べるための形にする（全角・半角、大文字・小文字、空白、会社の種類をそろえる） */
export function companyKey(name: string): string {
  let key = name.normalize("NFKC").toLowerCase().replace(/[㈱]/g, "(株)").replace(/[㈲]/g, "(有)");
  for (const term of CORPORATE_TERMS) key = key.split(term).join("");
  return key.replace(/[\s・･.,、。"'「」『』【】]/g, "");
}

/** 登録済みの企業から、名前が同じものを探す。見つからなければ null */
export function matchCompany<T extends { id: string; name: string }>(
  name: string | null,
  companies: T[],
): T | null {
  if (!name) return null;
  const key = companyKey(name);
  if (!key) return null;
  return companies.find((c) => companyKey(c.name) === key) ?? null;
}
