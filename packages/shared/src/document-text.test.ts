import { describe, expect, it } from "vitest";
import { countChars, safeFileName, toPlainText, toWordHtml } from "./document-text";

describe("countChars", () => {
  it("改行は数えず、空白・句読点・半角英数字は数える", () => {
    expect(countChars("私の強みは、\n粘り強さです。")).toBe(13);
    expect(countChars("a b\r\nc")).toBe(4);
    expect(countChars("")).toBe(0);
  });

  it("絵文字や 2 つの UTF-16 で表す文字も 1 文字", () => {
    expect(countChars("𠮷野家😀")).toBe(4);
  });
});

describe("safeFileName", () => {
  it("使えない文字を _ にし、空なら「書類」", () => {
    expect(safeFileName("自己PR/志望動機:A社")).toBe("自己PR_志望動機_A社");
    expect(safeFileName(" ... ")).toBe("書類");
  });
});

describe("toPlainText", () => {
  it("項目名・空行・本文を CRLF で並べる", () => {
    expect(toPlainText("自己PR", "一行目\n二行目")).toBe("自己PR\r\n\r\n一行目\r\n二行目\r\n");
  });
});

describe("toWordHtml", () => {
  it("1 行を 1 段落にし、HTML の記号はそのまま表示されるようにする", () => {
    const html = toWordHtml("自己<PR>", "一行目\n\n<b>&</b>");
    expect(html).toContain("<h1>自己&lt;PR&gt;</h1>");
    expect(html).toContain("<p>一行目</p>\n<p>&nbsp;</p>\n<p>&lt;b&gt;&amp;&lt;/b&gt;</p>");
    expect(html).not.toContain("<b>");
  });
});
