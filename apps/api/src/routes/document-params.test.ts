import { describe, expect, it } from "vitest";
import { BODY_MAX, parseDocumentCreate, parseDocumentUpdate } from "./document-params";

describe("parseDocumentCreate", () => {
  it("項目名の空白を整え、本文は省略できる", () => {
    expect(parseDocumentCreate({ title: "  自己 PR " })).toEqual({
      ok: true,
      value: { title: "自己 PR", body: "" },
    });
  });

  it("本文の改行を \\n にそろえる", () => {
    expect(parseDocumentCreate({ title: "ガクチカ", body: "一行目\r\n二行目\r三行目" })).toEqual({
      ok: true,
      value: { title: "ガクチカ", body: "一行目\n二行目\n三行目" },
    });
  });

  it.each([
    ["項目名が空", { title: " " }],
    ["項目名が長すぎる", { title: "あ".repeat(51) }],
    ["本文が長すぎる", { title: "自己PR", body: "あ".repeat(BODY_MAX + 1) }],
    ["本文が文字列でない", { title: "自己PR", body: 123 }],
    ["オブジェクトでない", "自己PR"],
  ])("%s はエラー", (_, input) => {
    expect(parseDocumentCreate(input).ok).toBe(false);
  });
});

describe("parseDocumentUpdate", () => {
  it("送った項目だけを読む。本文は空にもできる", () => {
    expect(parseDocumentUpdate({ body: "" })).toEqual({ ok: true, value: { body: "" } });
    expect(parseDocumentUpdate({ title: "志望動機" })).toEqual({
      ok: true,
      value: { title: "志望動機" },
    });
  });

  it("何もなければ・おかしい値ならエラー", () => {
    expect(parseDocumentUpdate({}).ok).toBe(false);
    expect(parseDocumentUpdate({ title: "" }).ok).toBe(false);
    expect(parseDocumentUpdate(null).ok).toBe(false);
  });
});
