"use client";

// いちばん外側（ルートのレイアウト）でエラーが起きたときの最後の受け皿。
// ルートのレイアウトの代わりに出るので、html・body とスタイルを自分で持つ
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="ja">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#f4f5f8",
          color: "#191c24",
          fontFamily: '"Hiragino Sans", "Noto Sans JP", sans-serif',
        }}
      >
        <main style={{ textAlign: "center", padding: 24 }}>
          <p style={{ fontSize: 18, fontWeight: 700 }}>エラーが起きました</p>
          <p style={{ color: "#6b7180", fontSize: 14 }}>少し待ってから、もう一度お試しください。</p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 16,
              padding: "10px 20px",
              border: 0,
              borderRadius: 12,
              background: "#3355ff",
              color: "#fff",
              fontWeight: 700,
            }}
          >
            もう一度読み込む
          </button>
        </main>
      </body>
    </html>
  );
}
