// ブラウザから API（/api/*）を呼ぶ。Cookie と Origin はブラウザが付けるので、ここでは JSON の出し入れだけ
import type { ApiError } from "@job-hunt/shared";

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; message: string };

export async function sendJson<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: `/api/${string}`,
  body?: unknown,
): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: {
        accept: "application/json",
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    return { ok: false, status: 0, message: "通信できませんでした。接続を確かめてください。" };
  }
  if (!res.ok) {
    const error = (await res.json().catch(() => null)) as ApiError | null;
    return {
      ok: false,
      status: res.status,
      message: error?.error.message ?? `うまくいきませんでした（${res.status}）`,
    };
  }
  const data = res.status === 204 ? (null as T) : ((await res.json()) as T);
  return { ok: true, data };
}
