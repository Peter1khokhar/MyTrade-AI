// ═══════════════════════════════════════════════════════════
// Forward test — every confirmed setup is taken on paper by the app itself, without risk limits
// or hand-picking, so its results show what the signals are really worth.
// ═══════════════════════════════════════════════════════════

import connectDB from '@/lib/db/connect';
import Trade from '@/lib/db/models/Trade';
import { hit } from '@/lib/auth/rate-limit';
import { MarketClosedError, MAX_HOLD_HOURS, runSignalEngine } from '@/lib/ai/signal-engine';
import { scanMarkets, SCAN_PAIRS, type DeskItem } from '@/lib/market/scan';
import { monitorActiveTrades } from '@/lib/trades/monitor';
import { alertUsers } from '@/lib/trades/alerts';
import { SYSTEM_USER } from '@/lib/trades/system-user';

/** The scanned markets plus the others these rules were measured on. */
export const TEST_PAIRS = [...SCAN_PAIRS, 'XAGUSD', 'USOIL', 'BTCUSD'];
/** Daily breakouts only ever made money outside forex. */
const DAILY_PAIRS = ['XAUTUSD', 'XAGUSD', 'XCUUSD', 'USOIL', 'UKOIL', 'BTCUSD', 'ETHUSD', 'NAS100', 'US30'];

interface NewTrade {
  pair: string;
  direction: 'BUY' | 'SELL';
  timeframe: '15m' | '1d';
  strategy: string;
  reason: string;
  confidence: number;
  levels: { entry: number; stopLoss: number; takeProfit1: number; takeProfit2: number; takeProfit3: number };
}

/** One open trade per market, strategy and side: the same setup seen twice is still one trade. */
async function record(t: NewTrade): Promise<boolean> {
  const same = { userId: SYSTEM_USER, pair: t.pair, direction: t.direction, timeframe: t.timeframe, strategy: t.strategy };
  const hours = MAX_HOLD_HOURS[t.timeframe];
  // A setup that just closed is not a new one until its own candle has passed.
  const quietMs = t.timeframe === '1d' ? 86_400_000 : 3600_000;
  if (await Trade.exists({ ...same, $or: [{ status: 'ACTIVE' }, { createdAt: { $gt: new Date(Date.now() - quietMs) } }] })) return false;
  const l = t.levels;
  await Trade.create({
    ...same,
    entryPrice: l.entry,
    entryTime: new Date(),
    tp1: l.takeProfit1,
    tp2: l.takeProfit2,
    tp3: l.takeProfit3,
    sl: l.stopLoss,
    maxExitTime: new Date(Date.now() + hours * 3600_000),
    status: 'ACTIVE',
    confidence: t.confidence,
    setup: 'CONFIRMED',
    reason: t.reason,
  });
  return true;
}

export interface ForwardRun {
  ran: boolean;
  /** New paper trades */
  recorded: number;
  /** Alerts sent to users */
  delivered: number;
}

/** Scans, records new setups and settles the open ones. At most once every five minutes across all servers. */
export async function runForwardTest(): Promise<ForwardRun> {
  await connectDB();
  if (!(await hit('forward-test', 1, 300))) return { ran: false, recorded: 0, delivered: 0 };

  const confirmed: DeskItem[] = [];
  let recorded = 0;
  for (const item of await scanMarkets(TEST_PAIRS)) {
    const d = item.desk;
    if (!d?.levels || (d.decision !== 'BUY' && d.decision !== 'SELL') || d.expiresAt * 1000 < Date.now()) continue;
    confirmed.push(item);
    if (await record({ pair: item.pair, direction: d.side, timeframe: '15m', strategy: d.strategyName, reason: d.reason, confidence: item.past?.won ?? 50, levels: d.levels })) recorded++;
  }

  const delivered = await alertUsers(confirmed);

  // Daily candles change once a day, so looking every six hours is enough.
  if (await hit('forward-test-daily', 1, 6 * 3600)) {
    for (const pair of DAILY_PAIRS) {
      try {
        const r = await runSignalEngine({ pair, timeframe: '1d', review: false });
        if (r.signal === 'HOLD' || !r.levels) continue;
        if (await record({ pair, direction: r.signal, timeframe: '1d', strategy: r.verdict.strategy, reason: r.verdict.reason, confidence: r.confidence, levels: r.levels })) recorded++;
      } catch (e) {
        if (!(e instanceof MarketClosedError)) console.error(`[forward] ${pair}:`, e instanceof Error ? e.message : e);
      }
    }
  }

  await monitorActiveTrades({ userId: SYSTEM_USER, notify: false });
  return { ran: true, recorded, delivered };
}
