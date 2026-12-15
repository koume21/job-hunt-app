// ログイン中のユーザーの Google カレンダーを使う準備（DB とつなぐ部分）。
// 連携がない・権限がない・連携切れのときは、画面に出せる説明付きのエラーにする。
import type { Db } from "@job-hunt/db";
import { findGoogleAccount, getGoogleAccessToken } from "./account";
import { CalendarApiError, CalendarClient, type CalendarApi } from "./calendar";
import { GoogleReauthRequiredError, GoogleTokenRefreshError, grantedGoogleScopes } from "./token";

/** カレンダーを使えなかった。status・code はそのまま API のエラーにする */
export class CalendarUnavailableError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "CalendarUnavailableError";
  }
}

const NOT_CONNECTED = new CalendarUnavailableError(
  409,
  "calendar_not_connected",
  "Google カレンダーと連携していません。設定から Google と連携し直してください",
);
const REAUTH_REQUIRED = new CalendarUnavailableError(
  409,
  "google_reauth_required",
  "Google との連携が切れています。もう一度ログインしてください",
);
const FAILED = new CalendarUnavailableError(
  502,
  "calendar_failed",
  "Google カレンダーに登録できませんでした。時間をおいてもう一度お試しください",
);

export async function getUserCalendar(db: Db, userId: string): Promise<CalendarApi> {
  const account = await findGoogleAccount(db, userId);
  if (!account || !grantedGoogleScopes(account.scope).calendar) throw NOT_CONNECTED;
  try {
    return new CalendarClient(await getGoogleAccessToken(db, account));
  } catch (err) {
    throw toCalendarUnavailable(err);
  }
}

/** トークン・カレンダー API のエラーを、画面に出せるエラーにする（それ以外はそのまま） */
export function toCalendarUnavailable(err: unknown): unknown {
  if (err instanceof CalendarUnavailableError) return err;
  if (err instanceof GoogleReauthRequiredError) return REAUTH_REQUIRED;
  if (err instanceof CalendarApiError) {
    console.warn("Google カレンダーのエラー", err.status);
    if (err.status === 401) return REAUTH_REQUIRED;
    if (err.status === 403) return NOT_CONNECTED;
    return FAILED;
  }
  if (err instanceof GoogleTokenRefreshError) return FAILED;
  return err;
}
