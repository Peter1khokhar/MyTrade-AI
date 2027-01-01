// ═══════════════════════════════════════════════════════════
// Market lean — which way the chart points right now, even when there
// is no breakout. Every input is measured from candles, so it is free.
// ═══════════════════════════════════════════════════════════

import type { RuleFrame, Side } from '@/lib/ai/rule-check';
import type { AssetClass } from '@/lib/market/instruments';

export interface MarketLean {
  /** Share of the evidence pointing up and down. They add up to 100. */
  up: number;
  down: number;
  side: Side;
  /** The larger of the two */
  score: number;
}

const RANGE_BARS = 20;

export function measureLean(price: number, frames: [RuleFrame, RuleFrame, RuleFrame], ema200Side: Side | null): MarketLean {
  const [htf, mid, entry] = frames;
  const vote = (d: string) => (d === 'BULLISH' ? 1 : d === 'BEARISH' ? 0 : 0.5);

  const range = entry.bars.slice(-RANGE_BARS);
  const high = Math.max(...range.map((b) => b.high));
  const low = Math.min(...range.map((b) => b.low));
  const position = high > low ? Math.min(1, Math.max(0, (price - low) / (high - low))) : 0.5;

  // [weight, 0 = down … 1 = up]
  const evidence: [number, number][] = [
    [2, ema200Side === null ? 0.5 : ema200Side === 'BUY' ? 1 : 0],
    [2, vote(htf.structure.bias)],
    [1.5, vote(mid.structure.bias)],
    [1, vote(entry.structure.bias)],
    [1, vote(htf.ind.trend.direction)],
    [1, vote(mid.ind.trend.direction)],
    [1, vote(entry.ind.trend.direction)],
    [1.5, position],
  ];
  const total = evidence.reduce((a, [w]) => a + w, 0);
  const up = Math.round((evidence.reduce((a, [w, v]) => a + w * v, 0) / total) * 100);
  const side: Side = up >= 50 ? 'BUY' : 'SELL';
  return { up, down: 100 - up, side, score: Math.max(up, 100 - up) };
}

/** Below this the evidence is too evenly split to name a direction. */
export const MIN_LEAN = 58;

type PastResult = { chance: number; avgR: number };

/**
 * What happened in the past when the lean was at least MIN_LEAN: how often price was further
 * in that direction 10 candles later, and the average result of the trade plan in R after spread.
 * Measured 2026-12-30 on Yahoo prices for all 16 markets (1h/4h: two years, 1d: full history).
 * A higher score did not make the chance reliably higher, so the score is not part of the table.
 * 15m and 30m only have 60 days of history, too little to claim anything but a coin flip.
 */
const PAST: Record<string, Record<'FOREX' | 'OTHER', Record<Side, PastResult>>> = {
  '1h': {
    FOREX: { BUY: { chance: 50, avgR: -0.06 }, SELL: { chance: 49, avgR: -0.02 } },
    OTHER: { BUY: { chance: 51, avgR: -0.03 }, SELL: { chance: 47, avgR: -0.03 } },
  },
  '4h': {
    FOREX: { BUY: { chance: 50, avgR: -0.03 }, SELL: { chance: 49, avgR: 0.02 } },
    OTHER: { BUY: { chance: 52, avgR: 0.05 }, SELL: { chance: 47, avgR: -0.05 } },
  },
  '1d': {
    FOREX: { BUY: { chance: 50, avgR: 0 }, SELL: { chance: 50, avgR: -0.02 } },
    OTHER: { BUY: { chance: 56, avgR: 0.16 }, SELL: { chance: 45, avgR: -0.05 } },
  },
};

/** Same measurement for confirmed daily breakouts outside forex. Only the buys made money. */
const DAILY_BREAKOUT: Record<Side, PastResult> = { BUY: { chance: 58, avgR: 0.23 }, SELL: { chance: 47, avgR: -0.02 } };

export function pastResult(timeframe: string, assetClass: AssetClass, side: Side, confirmed: boolean): PastResult & { measured: boolean } {
  if (confirmed && timeframe === '1d' && assetClass !== 'FOREX') return { ...DAILY_BREAKOUT[side], measured: true };
  const row = PAST[timeframe]?.[assetClass === 'FOREX' ? 'FOREX' : 'OTHER'][side];
  return row ? { ...row, measured: true } : { chance: 50, avgR: 0, measured: false };
}

// ── Learning from the user's own closed trades ──

/** Closed trades on the same market, timeframe and side, newest first (results in R). */
export type PastTrades = Record<Side, number[]>;

export interface Lesson {
  trades: number;
  losses: number;
  /** Losses in a row, counting back from the latest trade */
  streak: number;
  /** Extra evidence asked for before suggesting the same thing again */
  extraScore: number;
  /** Cut the size in half */
  halveRisk: boolean;
  text: string;
}

export function learnFrom(results: number[], side: Side): Lesson | null {
  if (results.length === 0) return null;
  const losses = results.filter((r) => r < 0).length;
  const firstNonLoss = results.findIndex((r) => r >= 0);
  const streak = firstNonLoss === -1 ? results.length : firstNonLoss;
  const extraScore = Math.min(15, streak * 5);
  const avg = results.reduce((a, b) => a + b, 0) / results.length;
  const halveRisk = streak > 0 || (results.length >= 5 && avg < 0);
  const name = side === 'BUY' ? 'buy' : 'sell';
  const text =
    streak > 0
      ? `Learned: your last ${streak === 1 ? name : `${streak} ${name}s`} here lost. Until one works, the size is halved and a suggestion needs a score of ${MIN_LEAN + extraScore}/100.`
      : `Learned: ${results.length - losses} of your last ${results.length} ${name} trades here did not lose${halveRisk ? ', but the total is negative, so the size is halved' : ''}.`;
  return { trades: results.length, losses, streak, extraScore, halveRisk, text };
}

// ── Size ──

export interface PositionSize {
  /** Share of the account lost if the stop is hit */
  riskPct: number;
  /** Units to trade for every $1,000 in the account, before leverage limits and fees */
  unitsPer1000: number;
  unitName: string;
}

const UNIT_NAMES: [RegExp, string][] = [
  [/^BTC/, 'BTC'],
  [/^ETH/, 'ETH'],
  [/^(XAU|PAXG|XAG)/, 'oz'],
  [/^XCU/, 'tonnes'],
  [/OIL$/, 'barrels'],
  [/^(NAS100|US30)$/, 'index units ($1 per point)'],
];

export function sizePosition(pair: string, entry: number, stop: number, riskPct: number): PositionSize {
  const usdRisk = 10 * riskPct; // riskPct of $1,000
  // USDJPY and the like are priced in the other currency, so a price move is worth 1/price dollars.
  const usdPerUnit = Math.abs(entry - stop) / (pair.startsWith('USD') ? entry : 1);
  const name = UNIT_NAMES.find(([re]) => re.test(pair))?.[1] ?? `${pair.slice(0, 3)} units`;
  return { riskPct, unitsPer1000: Number((usdRisk / usdPerUnit).toPrecision(2)), unitName: name };
}
