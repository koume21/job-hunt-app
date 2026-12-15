import { describe, expect, it, vi } from "vitest";
import { DEFAULT_GEMINI_MODEL, GeminiError, generateJson } from "./gemini";

const args = { apiKey: "key-1", system: "sys", user: "usr", schema: { type: "object" } };

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("generateJson", () => {
  it("キーをヘッダーで送り、JSON の答えを返す", async () => {
    const fetchFn = vi.fn(async () =>
      reply({ candidates: [{ content: { parts: [{ text: '{"results":' }, { text: "[]}" }] } }] }),
    );
    await expect(generateJson({ ...args, fetchFn })).resolves.toEqual({ results: [] });

    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain(`/models/${DEFAULT_GEMINI_MODEL}:generateContent`);
    expect(url).not.toContain("key-1"); // キーは URL に入れない
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("key-1");
    const body = JSON.parse(init.body as string);
    expect(body.generationConfig).toMatchObject({
      responseMimeType: "application/json",
      responseJsonSchema: { type: "object" },
      temperature: 0,
    });
    expect(body.systemInstruction.parts[0].text).toBe("sys");
  });

  it("混雑（503）なら 1 回だけやり直す", async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(reply({ error: { message: "busy" } }, 503))
      .mockResolvedValueOnce(reply({ candidates: [{ content: { parts: [{ text: "{}" }] } }] }));
    await expect(generateJson({ ...args, fetchFn, retryDelayMs: 0 })).resolves.toEqual({});
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("HTTP エラー・JSON でない答え・通信エラーは GeminiError", async () => {
    const busy = vi.fn(async () => reply({ error: { message: "quota" } }, 429));
    await expect(generateJson({ ...args, fetchFn: busy, retryDelayMs: 0 })).rejects.toMatchObject({
      name: "GeminiError",
      status: 429,
    });
    expect(busy).toHaveBeenCalledTimes(2); // やり直しても混雑ならエラー
    await expect(
      generateJson({
        ...args,
        fetchFn: vi.fn(async () => reply({ error: { message: "bad" } }, 400)),
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      generateJson({
        ...args,
        fetchFn: vi.fn(async () =>
          reply({ candidates: [{ content: { parts: [{ text: "oops" }] } }] }),
        ),
      }),
    ).rejects.toBeInstanceOf(GeminiError);
    await expect(
      generateJson({
        ...args,
        fetchFn: vi.fn(async () => {
          throw new Error("down");
        }),
      }),
    ).rejects.toMatchObject({ status: 0 });
  });
});
