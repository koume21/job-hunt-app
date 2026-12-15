// 各 API で共通に使う入力の確認

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** uuid の形か（形が違う ID を DB に渡すと PostgreSQL がエラーにするため、先に弾く） */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/** 入力の読み取り結果。おかしいときは画面に出せる説明を返す */
export type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };

/** JSON のオブジェクトか（null・配列は除く） */
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** PostgreSQL の一意制約違反（23505）か。drizzle は元のエラーを cause に入れる */
export function isUniqueViolation(err: unknown): boolean {
  for (let e: unknown = err; e; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === "23505") return true;
  }
  return false;
}
