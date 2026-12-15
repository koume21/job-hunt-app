import { getCloudflareContext } from "@opennextjs/cloudflare";
import { APP_HOST_HEADER } from "@job-hunt/shared";

/**
 * /api/* を Express の API（apps/api）へそのまま渡す。
 *
 * ブラウザから見ると Next.js と API が同じドメインになるので、Auth.js の Cookie をそのまま共有でき、CORS も要らない。
 * Auth.js の /api/auth/* は F2 で app/api/auth/[...nextauth]/route.ts を作る。そちらの方が具体的なパスなので優先される。
 */
async function forwardToApi(request: Request): Promise<Response> {
  const { env } = await getCloudflareContext({ async: true });
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const headers = new Headers(request.headers);
  // CSRF 対策の Origin チェック用に、ブラウザが開いているホストを渡す（ブラウザから送られた値は上書きする）
  headers.set(APP_HOST_HEADER, new URL(request.url).host);
  // next dev（Node.js）とバインディング（workerd）では Request・Response の実装が違い、
  // オブジェクトをそのまま受け渡すと失敗する。中身に分けて渡し、返ってきたものも作り直す。
  const res = await env.API.fetch(request.url, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: "manual",
  });
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers,
  });
}

export {
  forwardToApi as GET,
  forwardToApi as POST,
  forwardToApi as PUT,
  forwardToApi as PATCH,
  forwardToApi as DELETE,
};
