import type { ErrorRequestHandler, RequestHandler, Response } from "express";
import type { ApiError } from "@job-hunt/shared";

/** API 設計（docs/07-api.md）のエラー形式で返す */
export function sendError(res: Response, status: number, code: string, message: string) {
  const body: ApiError = { error: { code, message } };
  res.status(status).json(body);
}

export const notFound: RequestHandler = (_req, res) => {
  sendError(res, 404, "not_found", "見つかりません");
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  console.error(err);
  // JSON が壊れているなど、express.json() が出すエラーは 400
  if (err?.type === "entity.parse.failed") {
    sendError(res, 400, "bad_request", "リクエストの形式が正しくありません");
    return;
  }
  sendError(res, 500, "internal_error", "サーバーでエラーが起きました");
};
