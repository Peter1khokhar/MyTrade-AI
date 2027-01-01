// ═══════════════════════════════════════════════════════════
// Advice on an open trade: hold it, protect it or leave it.
//
// Measured 2026-12-31 on about 48,000 past setups in 16 markets: ten ways of leaving early
// (moving averages, opposite breakouts, trailing stops, time) were compared with simply
// holding to the stop and targets, with the stop moved to entry after target 1.
// None beat holding. So EXIT is only given when the plan itself is over, or when the
// market broke out the other way on a timeframe where leaving did about as well.
// ═══════════════════════════════════════════════════════════

import type { OHLCBar } from '@/lib/indicators/technical';

export interface OpenTrade {
  direction: 'BUY' | 'SELL';
  timeframe: string;
  entryPrice: number;
  sl: number;
  tp1: number;
  tp2: number;
  tp3: number;
  targetsHit?: number;
  entryTime: Date;
  maxExitTime: Date;
}

export interface TradeAdvice {
  action: 'HOLD' | 'PROTECT' | 'EXIT';
  text: string;
  /** Where the trade stands at the live price, in R (1R = the amount risked), before partial profits */
  nowR: number;
}

const RANGE_BARS = 20;
/** An opposite breakout stays worth mentioning for this many candles. */
const FRESH_BARS = 3;

/** @param bars closed candles of the trade's own timeframe, oldest first */
export function adviseTrade(t: OpenTrade, price: number, bars: OHLCBar[], barSeconds: number, nowMs = Date.now()): TradeAdvice {
  const s = t.direction === 'BUY' ? 1 : -1;
  const risk = Math.abs(t.entryPrice - t.sl) || Number.EPSILON;
  const nowR = Number(((s * (price - t.entryPrice)) / risk).toFixed(2));
  // The monitor only reads closed candles, so the live price can be a step ahead of it.
  const reached = Math.max(t.targetsHit ?? 0, [t.tp1, t.tp2, t.tp3].filter((tp) => s * (price - tp) >= 0).length);
  const stop = reached > 0 ? t.entryPrice : t.sl;
  const make = (action: TradeAdvice['action'], text: string): TradeAdvice => ({ action, text, nowR });

  if (reached >= 3) return make('EXIT', 'The last target is reached. Take the profit.');
  if (s * (price - stop) <= 0)
    return make('EXIT', reached > 0 ? `Price is back at your entry after target ${reached}. Close what is left.` : 'Price is at or past the stop. Take the loss and do not move the stop.');
  if (nowMs >= t.maxExitTime.getTime()) return make('EXIT', 'The time for this trade is over. Close it at the current price.');

  const entrySec = t.entryTime.getTime() / 1000;
  let against = false;
  for (let i = Math.max(RANGE_BARS, bars.length - FRESH_BARS); i < bars.length; i++) {
    if (bars[i].time! + barSeconds <= entrySec) continue;
    const range = bars.slice(i - RANGE_BARS, i);
    if (s > 0 ? bars[i].close < Math.min(...range.map((b) => b.low)) : bars[i].close > Math.max(...range.map((b) => b.high))) against = true;
  }

  if (reached > 0) {
    const plan = `Target ${reached} is reached: a third should be closed at each target, with the stop at your entry ${t.entryPrice}.`;
    return make('PROTECT', against ? `${plan} The market has turned against you, so keep that stop in place.` : `${plan} Let the rest run.`);
  }
  if (against) {
    const what = `A ${t.timeframe} candle broke out of its 20-candle range against this trade.`;
    return t.timeframe === '1d'
      ? make('HOLD', `${what} On the daily chart, holding to the stop did slightly better in past testing. Do not add to it.`)
      : make('EXIT', `${what} In past testing, leaving here did about as well as waiting for the stop, with less money at risk.`);
  }
  return make('HOLD', `The plan is still intact. Keep the stop at ${t.sl}; next target ${t.tp1}.`);
}
