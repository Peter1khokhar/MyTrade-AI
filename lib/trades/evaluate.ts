// ═══════════════════════════════════════════════════════════
// Candle-replay trade evaluation (pure, no I/O)
//
// Rules (standard, conservative):
//  • Before TP1: the original stop is live. A stop-out is a LOSS.
//  • When TP1 is reached the stop moves to break-even and the trade
//    keeps running for TP2 / TP3. It is a WIN (graded by the highest
//    target reached) whether it later hits TP3, break-even or times out.
//  • The result assumes a third of the position is closed at each target,
//    and the rest at wherever the trade finally ends.
//  • If one candle touches both the stop and a target, we assume the
//    stop was hit first (we can't see inside the candle).
//  • No TP1 and no stop by maxExitTime → TIMEOUT at the last close.
// ═══════════════════════════════════════════════════════════

export interface EvalBar {
  time: number; // unix seconds, candle open
  high: number;
  low: number;
  close: number;
}

export interface EvalTrade {
  direction: 'BUY' | 'SELL';
  entryPrice: number;
  sl: number;
  tp1: number;
  tp2: number;
  tp3: number;
  entryTime: Date;
  maxExitTime: Date;
}

export type ExitReason = 'TP1_HIT' | 'TP2_HIT' | 'TP3_HIT' | 'SL_HIT' | 'TIMEOUT';

export interface EvalResult {
  closed: boolean;
  exitReason?: ExitReason;
  exitPrice?: number;
  exitTime?: Date;
  /** Highest target reached so far (0 = none) */
  targetsHit: 0 | 1 | 2 | 3;
  /** Best / worst excursion in price units (favourable positive) */
  mfePrice: number;
  maePrice: number;
  /** Result in multiples of initial risk */
  rMultiple?: number;
  /** Bars actually inspected */
  barsUsed: number;
  /** Unix seconds up to which candles have been evaluated — pass back as `resume.fromSec` next time */
  evaluatedUntil: number;
}

/** State carried between runs so each run only needs the candles since the last one. */
export interface EvalResume {
  fromSec: number;
  targetsHit: number;
  mfePrice: number;
  maePrice: number;
  lastClose?: number;
}

export function evaluateTrade(trade: EvalTrade, bars: EvalBar[], barSeconds: number, nowMs = Date.now(), resume?: EvalResume): EvalResult {
  const isBuy = trade.direction === 'BUY';
  const s = isBuy ? 1 : -1;
  const risk = Math.abs(trade.entryPrice - trade.sl) || Number.EPSILON;
  const entrySec = trade.entryTime.getTime() / 1000;
  const expirySec = trade.maxExitTime.getTime() / 1000;
  const targets = [trade.tp1, trade.tp2, trade.tp3];
  const startSec = Math.max(entrySec, resume?.fromSec ?? entrySec);

  let targetsHit = (Math.min(3, Math.max(0, resume?.targetsHit ?? 0)) as 0 | 1 | 2 | 3);
  let stop = targetsHit > 0 ? trade.entryPrice : trade.sl;
  let mfe = resume?.mfePrice ?? 0;
  let mae = resume?.maePrice ?? 0;
  let used = 0;
  let lastClose = resume?.lastClose ?? trade.entryPrice;
  let lastTime = startSec;

  const fav = (p: number) => s * (p - trade.entryPrice);
  // `price` is where the part of the position still open was closed.
  const total = (price: number) => {
    const banked = targets.slice(0, targetsHit).reduce((sum, t) => sum + fav(t), 0);
    return Number(((banked + (3 - targetsHit) * fav(price)) / 3 / risk).toFixed(2));
  };
  const done = (reason: ExitReason, price: number, t: number): EvalResult => ({
    closed: true,
    exitReason: reason,
    exitPrice: price,
    exitTime: new Date(t * 1000),
    targetsHit,
    mfePrice: mfe,
    maePrice: mae,
    rMultiple: total(price),
    barsUsed: used,
    evaluatedUntil: t,
  });

  for (const bar of bars) {
    // Only candles that close after entry; the entry candle itself is partially before entry,
    // so it counts only if it ends after the entry time.
    // Fresh start: the entry candle counts if it closes after entry.
    // Resuming: only candles that start after the last evaluated point, so nothing is judged twice.
    if (resume ? bar.time < startSec : bar.time + barSeconds <= startSec) continue;
    if (bar.time >= expirySec) break;
    used++;

    const best = isBuy ? bar.high : bar.low;
    const worst = isBuy ? bar.low : bar.high;
    mfe = Math.max(mfe, fav(best));
    mae = Math.min(mae, fav(worst));
    const barEnd = bar.time + barSeconds;

    const stopTouched = s * (worst - stop) <= 0;
    if (stopTouched) {
      // Pessimistic: the stop wins any same-candle tie.
      if (targetsHit === 0) return done('SL_HIT', trade.sl, barEnd);
      return done(`TP${targetsHit}_HIT` as ExitReason, stop, barEnd);
    }

    while (targetsHit < 3 && s * (best - targets[targetsHit]) >= 0) {
      targetsHit = (targetsHit + 1) as 1 | 2 | 3;
      if (targetsHit === 1) stop = trade.entryPrice; // move to break-even
    }
    if (targetsHit === 3) return done('TP3_HIT', trade.tp3, barEnd);

    lastClose = bar.close;
    lastTime = barEnd;
  }

  if (nowMs / 1000 >= expirySec) {
    if (targetsHit > 0) return done(`TP${targetsHit}_HIT` as ExitReason, lastClose, Math.min(lastTime, expirySec));
    return done('TIMEOUT', lastClose, Math.min(lastTime, expirySec));
  }

  return { closed: false, targetsHit, mfePrice: mfe, maePrice: mae, barsUsed: used, evaluatedUntil: lastTime };
}
