// メール本文の表示。本文はテキストとして出す（HTML として解釈しないので、メールに仕込まれたスクリプトは動かない）。
// http・https の URL だけをリンクにする。

/** URL の終わりに付きやすい句読点・閉じかっこは URL に含めない */
const URL_RE = /https?:\/\/[^\s<>"'()（）「」『』【】]+/g;
const TRAILING_RE = /[.,;:!?、。．，！？]+$/;

type Piece = { type: "text"; value: string } | { type: "link"; value: string };

export function splitLinks(text: string): Piece[] {
  const pieces: Piece[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_RE)) {
    const url = match[0].replace(TRAILING_RE, "");
    const start = match.index;
    if (start > last) pieces.push({ type: "text", value: text.slice(last, start) });
    pieces.push({ type: "link", value: url });
    last = start + url.length;
  }
  if (last < text.length) pieces.push({ type: "text", value: text.slice(last) });
  return pieces;
}

export function EmailBody({ text }: { text: string }) {
  return (
    <div className="mt-6 text-[15px] leading-loose break-words whitespace-pre-wrap">
      {splitLinks(text).map((piece, i) =>
        piece.type === "link" ? (
          <a
            key={i}
            href={piece.value}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-brand underline"
          >
            {piece.value}
          </a>
        ) : (
          <span key={i}>{piece.value}</span>
        ),
      )}
    </div>
  );
}
