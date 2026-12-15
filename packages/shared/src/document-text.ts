// 書類の文字数と、書き出すファイルの中身（ブラウザで使う。DOM に依存しないのでテストしやすい）

/**
 * 文字数。ES の字数制限に合わせ、改行は数えない（空白・句読点は数える）。
 * 絵文字や「𠮷」のように 2 つの UTF-16 で表す文字も 1 文字として数える
 */
export function countChars(text: string): number {
  let n = 0;
  for (const ch of text) {
    if (ch !== "\n" && ch !== "\r") n++;
  }
  return n;
}

/** ファイル名に使えない文字を除く（Windows・Mac の両方で保存できるように） */
export function safeFileName(title: string): string {
  const name = Array.from(title, (ch) =>
    ch.charCodeAt(0) < 0x20 || '\\/:*?"<>|'.includes(ch) ? "_" : ch,
  )
    .join("")
    .replace(/^[\s.]+|[\s.]+$/g, "")
    .slice(0, 60);
  return name || "書類";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** テキストファイルの中身。Windows のメモ帳でも崩れないよう改行は CRLF にする */
export function toPlainText(title: string, body: string): string {
  return `${title}\r\n\r\n${body.replace(/\r?\n/g, "\r\n")}\r\n`;
}

/**
 * Word で開けるファイル（.doc）の中身。Word は HTML を .doc として開けるので、
 * 見出しと段落だけの HTML を作る（.docx を作るライブラリを入れずに済む）
 */
export function toWordHtml(title: string, body: string): string {
  const paragraphs = body
    .split(/\r?\n/)
    .map((line) => `<p>${line ? escapeHtml(line) : "&nbsp;"}</p>`)
    .join("\n");
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{font-family:"游明朝","Yu Mincho",serif;font-size:10.5pt;line-height:1.7}p{margin:0}h1{font-size:14pt}</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
${paragraphs}
</body>
</html>
`;
}
