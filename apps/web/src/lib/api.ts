// サーバーコンポーネントから Express の API（apps/api）を呼ぶ
import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

/**
 * GET で API を呼んで JSON を返す。
 * ブラウザを通さず Service Binding で直接呼ぶ（速い）。ログイン中のユーザーが分かるよう Cookie をそのまま渡す。
 */
export async function getFromApi<T>(path: `/api/${string}`): Promise<T> {
  const { env } = await getCloudflareContext({ async: true });
  const incoming = await headers();
  const host = incoming.get("host") ?? "localhost";
  const protocol = incoming.get("x-forwarded-proto") ?? "https";

  const res = await env.API.fetch(`${protocol}://${host}${path}`, {
    headers: {
      accept: "application/json",
      cookie: incoming.get("cookie") ?? "",
    },
  });
  if (!res.ok) {
    throw new ApiRequestError(res.status, `${path} の取得に失敗しました（${res.status}）`);
  }
  return (await res.json()) as T;
}
