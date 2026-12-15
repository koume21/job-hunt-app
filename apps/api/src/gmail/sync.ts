// 1 人分の Gmail の取り込み（docs/05-architecture.md「メールの定期取得」）。
// DB・Cloudflare には依存しない（テストしやすくするため）。判定（analyze）と保存（saveEmail）は呼び出す側が渡す。
// 読んだメールはまとめて判定する（AI に何通かまとめて送り、通信回数を抑えるため）。
//
// 取り込みは 2 種類ある。
// 1. 差分取得：前回の取得位置（gmail_history_id）より後に届いたメールを history.list で受け取る
// 2. さかのぼり取得：初回と、取得位置が古すぎて使えないとき（約 1 週間放置で 404）に、直近 30 日分を新しい順に取り込む。
//    Workers の制限（1 回の起動での通信回数・CPU 時間）に収めるため、1 回に maxMessages 通まで取り、
//    残りは gmail_backfill_before（この日時より前がまだ）を覚えて次の回に続きを取る
//
// どちらも、メールを保存し終えてから取得位置を進める（途中で失敗しても、次の回に同じところから取り直せる）。
// 同じメールを 2 回保存しようとしても、DB の UNIQUE(user_id, gmail_message_id) で弾く。
import type { EmailAnalysis } from "../ai/analyze";
import { GmailApiError, type GmailApi } from "./client";
import { isIncomingMessage, parseGmailMessage, type ParsedEmail } from "./message";

/** さかのぼって取り込む日数 */
export const BACKFILL_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface MailboxSyncState {
  /** 差分取得の位置。NULL ならまだ一度も取り込んでいない */
  historyId: string | null;
  /** さかのぼり取得の途中位置。NULL なら済んでいる */
  backfillBefore: Date | null;
}

export interface MailboxSyncResult extends MailboxSyncState {
  /** Gmail から読んだメール数 */
  fetched: number;
  /** 就活メールと判定して保存に回したメール数 */
  saved: number;
}

export async function syncMailbox(options: {
  gmail: GmailApi;
  state: MailboxSyncState;
  /** 1 回に読むメールの上限 */
  maxMessages: number;
  now: Date;
  /** 就活メールを保存する（同じメールが来ても二重に保存しないこと） */
  /** メールをまとめて判定する（入力と同じ順番で結果を返す） */
  analyze: (emails: ParsedEmail[]) => Promise<EmailAnalysis[]>;
  /** 就活メールを保存する（同じメールが来ても二重に保存しないこと） */
  saveEmail: (email: ParsedEmail, analysis: EmailAnalysis) => Promise<void>;
}): Promise<MailboxSyncResult> {
  const { gmail, maxMessages, now, analyze, saveEmail } = options;
  /** 読んだメール（判定はあとでまとめて行う） */
  const collected: ParsedEmail[] = [];
  let { historyId, backfillBefore } = options.state;
  let fetched = 0;
  let saved = 0;

  /** 1 通読んで、就活メールなら保存する。読めたら受信日時（ミリ秒）を返す */
  async function processMessage(id: string): Promise<number | null> {
    fetched++;
    let message;
    try {
      message = await gmail.getMessage(id);
    } catch (err) {
      // 取得までの間に消されたメール
      if (err instanceof GmailApiError && err.status === 404) return null;
      throw err;
    }
    const parsed = parseGmailMessage(message);
    if (isIncomingMessage(message)) collected.push(parsed);
    return parsed.receivedAt.getTime();
  }

  /** 今の取得位置を Gmail から受け取り、直近 30 日分のさかのぼり取得を始める */
  async function restart() {
    const profile = await gmail.getProfile();
    historyId = profile.historyId;
    backfillBefore = now;
  }

  // --- 1. 差分取得 ---------------------------------------------------------
  if (historyId === null) {
    await restart();
  } else {
    const records: { id: string; messageIds: string[] }[] = [];
    let latestHistoryId: string | null = null;
    let truncated = false;
    try {
      let pageToken: string | undefined;
      let count = 0;
      collect: do {
        const page = await gmail.listHistory(historyId, pageToken);
        for (const record of page.history ?? []) {
          // 1 つの記録はまとめて処理する（途中で区切ると取得位置を決められないため）。
          // 少なくとも 1 つは処理して、上限が小さくても先へ進めるようにする
          if (count >= maxMessages && records.length > 0) {
            truncated = true;
            break collect;
          }
          const messageIds = (record.messagesAdded ?? [])
            .map((added) => added.message)
            .filter((m) => isIncomingMessage(m))
            .map((m) => m.id);
          records.push({ id: record.id, messageIds });
          count += messageIds.length;
        }
        latestHistoryId = page.historyId;
        pageToken = page.nextPageToken;
      } while (pageToken);
    } catch (err) {
      if (!(err instanceof GmailApiError && err.status === 404)) throw err;
      // 取得位置が古すぎる → 直近 30 日分を取り直す
      await restart();
      records.length = 0;
      latestHistoryId = null;
      truncated = false;
    }

    const seen = new Set<string>();
    for (const record of records) {
      for (const id of record.messageIds) {
        if (seen.has(id)) continue;
        seen.add(id);
        await processMessage(id);
      }
    }
    if (records.length > 0 || latestHistoryId) {
      historyId = truncated ? records[records.length - 1].id : (latestHistoryId ?? historyId);
    }
  }

  // --- 2. さかのぼり取得（残っていて、上限に余裕があるとき） -------------------
  const budget = maxMessages - fetched;
  if (backfillBefore !== null && budget > 0) {
    const afterSec = Math.floor((now.getTime() - BACKFILL_DAYS * DAY_MS) / 1000);
    const beforeSec = Math.ceil(backfillBefore.getTime() / 1000);
    const page = await gmail.listMessages(
      `after:${afterSec} before:${beforeSec} -in:sent -in:drafts -in:chats`,
      Math.min(budget, 500),
    );
    const ids = page.messages?.map((m) => m.id) ?? [];
    let oldest: number | null = null;
    for (const id of ids) {
      const receivedAt = await processMessage(id);
      if (receivedAt !== null && (oldest === null || receivedAt < oldest)) oldest = receivedAt;
    }

    if (!page.nextPageToken && ids.length < Math.min(budget, 500)) {
      // 30 日分を最後まで取り込んだ
      backfillBefore = null;
    } else if (oldest !== null) {
      // 次はこれより前から。before: は秒単位なので、同じ秒のメールは次の回にもう一度読む（保存は二重にならない）。
      // ただし同じ秒に上限以上のメールがあると進めなくなるので、そのときは秒を 1 つ戻す
      const next = Math.ceil(oldest / 1000) < beforeSec ? oldest : (beforeSec - 1) * 1000;
      backfillBefore = new Date(next);
    } else {
      // すべて取得前に消されていた。次の回は同じ範囲を取り直す
    }
  }

  // --- 3. まとめて判定し、就活メールだけを保存する（保存し終えてから取得位置を返す） ---------
  if (collected.length > 0) {
    const analyses = await analyze(collected);
    for (let i = 0; i < collected.length; i++) {
      const analysis = analyses[i];
      if (analysis?.isJobHunting) {
        await saveEmail(collected[i], analysis);
        saved++;
      }
    }
  }

  return { historyId, backfillBefore, fetched, saved };
}
