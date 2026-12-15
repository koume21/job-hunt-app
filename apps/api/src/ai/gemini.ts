// Google Gemini API（generateContent）を fetch で直接呼び、JSON で答えを受け取る。
// AI のプロバイダーは「一旦 Gemini」なので、呼び出しはこのファイルだけにまとめ、差し替えやすくしておく。
// DB・Cloudflare には依存しない（テストしやすくするため）。

const GEMINI_API = "https://generativelanguage.googleapis.com/v1beta/models";

/** 何も指定がないときのモデル（安くて速い Flash-Lite） */
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/** 待つ時間の上限 */
const TIMEOUT_MS = 60_000;
/** 混雑（429・503）のとき、やり直すまで待つ時間。やり直しは 1 回だけ（通信回数の上限があるため） */
export const RETRY_DELAY_MS = 3_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Gemini がエラーを返した・答えが読めなかった */
export class GeminiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "GeminiError";
  }
}

interface GenerateContentResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
}

/**
 * 指示文（system）と入力（user）を送り、JSON Schema に沿った JSON を受け取る。
 * @throws GeminiError 通信エラー・HTTP エラー・JSON として読めない答え
 */
export async function generateJson(options: {
  apiKey: string;
  model?: string;
  system: string;
  user: string;
  schema: object;
  fetchFn?: typeof fetch;
  /** テスト用：やり直すまで待つ時間 */
  retryDelayMs?: number;
}): Promise<unknown> {
  const {
    apiKey,
    model = DEFAULT_GEMINI_MODEL,
    system,
    user,
    schema,
    fetchFn = (input, init) => fetch(input, init),
  } = options;

  const send = async (): Promise<Response> => {
    try {
      return await fetchFn(`${GEMINI_API}/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
            responseJsonSchema: schema,
          },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      throw new GeminiError(0, `Gemini に接続できませんでした: ${String(err)}`);
    }
  };

  let res = await send();
  // 混雑は一時的なことが多いので、少し待って 1 回だけやり直す
  if (res.status === 429 || res.status === 503) {
    await res.body?.cancel();
    await sleep(options.retryDelayMs ?? RETRY_DELAY_MS);
    res = await send();
  }

  const body = (await res.json().catch(() => ({}))) as GenerateContentResponse;
  if (!res.ok) {
    // エラーの説明にメールの中身は入らないが、念のため長さを絞る
    throw new GeminiError(
      res.status,
      `Gemini が ${res.status} を返しました: ${(body.error?.message ?? "").slice(0, 200)}`,
    );
  }
  if (body.promptFeedback?.blockReason) {
    throw new GeminiError(200, `Gemini が答えませんでした（${body.promptFeedback.blockReason}）`);
  }
  const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  try {
    return JSON.parse(text);
  } catch {
    throw new GeminiError(
      200,
      `Gemini の答えを JSON として読めませんでした（${body.candidates?.[0]?.finishReason ?? "不明"}）`,
    );
  }
}
