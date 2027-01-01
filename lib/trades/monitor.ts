// ═══════════════════════════════════════════════════════════
// Trade monitor — replays candles since entry for every open trade,
// so outcomes are correct no matter how rarely this runs.
// ═══════════════════════════════════════════════════════════

import { after } from 'next/server';
import connectDB from '@/lib/db/connect';
import Trade from '@/lib/db/models/Trade';
import Notification from '@/lib/db/models/Notification';
import { getCandlesSince } from '@/lib/market/candles';
import { getPipSize, getPricePrecision } from '@/lib/market/instruments';
import { evaluateTrade, type EvalBar } from '@/lib/trades/evaluate';
import User from '@/lib/db/models/User';
import { escapeHtml, sendTelegramMessage } from '@/lib/telegram/send';
import { SYSTEM_USER } from '@/lib/trades/system-user';
import { autoTriggerLearning } from '@/lib/ai/learning-analyzer';

export interface MonitorSummary {
  checked: number;
  closed: number;
  repaired: number;
  skippedPairs: string[];
}

const LABEL: Record<string, string> = {
  TP1_HIT: 'Target 1 hit',
  TP2_HIT: 'Target 2 hit',
  TP3_HIT: 'Target 3 hit',
  SL_HIT: 'Stopped out',
  TIMEOUT: 'Timed out',
};

/**
 * @param opts.userId limit to one user's trades (used for on-demand refresh)
 */
export async function monitorActiveTrades(opts: { userId?: string; notify?: boolean } = {}): Promise<MonitorSummary> {
  await connectDB();

  const scope = opts.userId ? { userId: opts.userId } : {};
  // Also repair trades closed by the old monitor, which set WIN/LOSS without an exitReason
  // and so were never counted in win-rate stats. Only in the scheduled run: some are too old for
  // the price feeds to cover, and retrying them held up the dashboard on every visit.
  const trades = await Trade.find(
    opts.userId
      ? { ...scope, status: 'ACTIVE' }
      : { $or: [{ status: 'ACTIVE' }, { status: { $in: ['WIN', 'LOSS'] }, exitReason: { $exists: false } }] }
  );

  const summary: MonitorSummary = { checked: 0, closed: 0, repaired: 0, skippedPairs: [] };
  if (trades.length === 0) return summary;

  // One candle fetch per pair, covering its oldest open trade.
  const byPair = new Map<string, typeof trades>();
  for (const t of trades) byPair.set(t.pair, [...(byPair.get(t.pair) ?? []), t]);

  for (const [pair, list] of byPair) {
    const resumeSec = (t: (typeof list)[number]) =>
      t.status === 'ACTIVE' && t.lastCheckedAt ? new Date(t.lastCheckedAt).getTime() / 1000 : new Date(t.entryTime).getTime() / 1000;
    const fromSec = Math.min(...list.map(resumeSec));
    let bars: EvalBar[] = [];
    let barSeconds = 300;
    try {
      ({ bars, barSeconds } = await getCandlesSince(pair, fromSec));
    } catch (e) {
      console.error(`[monitor] candles failed for ${pair}:`, e);
    }
    if (bars.length === 0) {
      summary.skippedPairs.push(pair);
      continue;
    }

    const pip = getPipSize(pair);
    const digits = getPricePrecision(pair);

    for (const trade of list) {
      summary.checked++;
      const legacy = trade.status !== 'ACTIVE';

      // Never decide a trade from candles that start after its entry — part of its life would be invisible.
      const startSec = resumeSec(trade);
      if (bars[0].time > startSec) {
        if (!summary.skippedPairs.includes(pair)) summary.skippedPairs.push(pair);
        continue;
      }

      const res = evaluateTrade(
        {
          direction: trade.direction,
          entryPrice: trade.entryPrice,
          sl: trade.sl,
          tp1: trade.tp1,
          tp2: trade.tp2,
          tp3: trade.tp3,
          entryTime: new Date(trade.entryTime),
          maxExitTime: new Date(trade.maxExitTime),
        },
        bars,
        barSeconds,
        Date.now(),
        !legacy && trade.lastCheckedAt
          ? { fromSec: startSec, targetsHit: trade.targetsHit ?? 0, mfePrice: (trade.mfe ?? 0) * pip, maePrice: (trade.mae ?? 0) * pip }
          : undefined
      );

      trade.mfe = Number((res.mfePrice / pip).toFixed(1));
      trade.mae = Number((res.maePrice / pip).toFixed(1));
      trade.targetsHit = res.targetsHit;
      trade.lastCheckedAt = new Date(res.evaluatedUntil * 1000);

      if (res.closed && res.exitReason && res.exitPrice !== undefined) {
        trade.status = 'CLOSED';
        trade.exitReason = res.exitReason;
        trade.exitPrice = Number(res.exitPrice.toFixed(digits));
        trade.exitTime = res.exitTime;
        trade.rResult = res.rMultiple;
        trade.pipsResult = Number(((res.rMultiple! * Math.abs(trade.entryPrice - trade.sl)) / pip).toFixed(1));
        await trade.save();

        if (legacy) summary.repaired++;
        else summary.closed++;

        if (!legacy && opts.notify !== false && String(trade.userId) !== SYSTEM_USER) {
          const win = res.exitReason.startsWith('TP');
          const title = `${LABEL[res.exitReason]}: ${trade.pair} ${trade.direction}`;
          const message = `${trade.pair} ${trade.direction} from ${trade.entryPrice} closed at ${trade.exitPrice}: ${
              trade.rResult! >= 0 ? '+' : ''
            }${trade.rResult}R (${trade.pipsResult! >= 0 ? '+' : ''}${trade.pipsResult} pips).${win && res.targetsHit < 3 ? ' Stop had moved to break-even after TP1.' : ''}`;
          await Notification.create({
            userId: trade.userId,
            type: 'trade_closed',
            title,
            message,
            isRead: false,
            pair: trade.pair,
          }).catch((e: unknown) => console.error('[monitor] notification failed:', e));
          const user = await User.findById(trade.userId).select('telegramChatId telegramConnected').lean();
          if (user?.telegramConnected && user.telegramChatId) await sendTelegramMessage(user.telegramChatId, `<b>${escapeHtml(title)}</b>\n${escapeHtml(message)}\n<i>Paper trade.</i>`);
        }
      } else if (!legacy) {
        await trade.save();
      }
      // A legacy WIN/LOSS whose window hasn't ended can't be decided yet — leave it untouched.
    }
  }

  return summary;
}

// ── Throttle for on-demand refresh (per server instance) ──
const lastRun = new Map<string, number>();

/** Refresh a user's trades at most once per `minIntervalMs`. Never throws. */
export async function refreshUserTrades(userId: string, minIntervalMs = 120_000): Promise<MonitorSummary | null> {
  const now = Date.now();
  if (now - (lastRun.get(userId) ?? 0) < minIntervalMs) return null;
  lastRun.set(userId, now);
  try {
    const summary = await monitorActiveTrades({ userId });
    // Writes a new lesson once 20 more trades have closed. After the response, because it may ask the AI.
    if (summary.closed > 0) after(() => autoTriggerLearning(userId));
    return summary;
  } catch (e) {
    console.error('[monitor] user refresh failed:', e);
    return null;
  }
}
