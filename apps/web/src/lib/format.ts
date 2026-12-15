// 日時の表示（日本時間）。サーバーとブラウザで同じ表示になるよう、タイムゾーンを決めておく

const shortFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const weekdayFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  weekday: "short",
});

function parts(date: Date) {
  const map = Object.fromEntries(shortFormat.formatToParts(date).map((p) => [p.type, p.value]));
  return { month: map.month, day: map.day, hour: map.hour, minute: map.minute };
}

/** 一覧用：12/7 09:12 */
export function formatShortDateTime(iso: string): string {
  const { month, day, hour, minute } = parts(new Date(iso));
  return `${month}/${day} ${hour}:${minute}`;
}

/** 本文・予定用：12/7（月）09:12 */
export function formatDateTimeWithWeekday(iso: string): string {
  const date = new Date(iso);
  const { month, day, hour, minute } = parts(date);
  return `${month}/${day}（${weekdayFormat.format(date)}）${hour}:${minute}`;
}

const dateKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** 日本時間の日付（YYYY-MM-DD）。「今日」かどうかの判定などに使う */
export function dateKey(date: Date): string {
  return dateKeyFormat.format(date);
}

/** 日付だけ：12/7（月） */
export function formatDateWithWeekday(iso: string): string {
  const date = new Date(iso);
  const { month, day } = parts(date);
  return `${month}/${day}（${weekdayFormat.format(date)}）`;
}

/** 時刻だけ：09:12 */
export function formatTime(iso: string): string {
  const { hour, minute } = parts(new Date(iso));
  return `${hour}:${minute}`;
}

const inputFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/** <input type="datetime-local"> の値（日本時間の YYYY-MM-DDTHH:mm） */
export function toJstInputValue(iso: string): string {
  return inputFormat.format(new Date(iso)).replace(" ", "T");
}

/** <input type="datetime-local"> の値を、日本時間として API に送る ISO 8601 にする */
export function fromJstInputValue(value: string): string {
  return `${value.slice(0, 16)}:00+09:00`;
}

/** 日本時間の今日の 0 時（ISO 8601）。「今日以降」の絞り込みに使う */
export function startOfJstDayIso(now: Date = new Date()): string {
  return `${dateKey(now)}T00:00:00+09:00`;
}
