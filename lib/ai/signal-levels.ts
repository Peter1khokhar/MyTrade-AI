// ═══════════════════════════════════════════════════════════
// Deterministic trade levels
// The AI decides direction and grades the setup. Prices are computed
// here from market structure + ATR, so they are always on the right
// side of entry, sized to volatility, and rounded to the instrument.
// ═══════════════════════════════════════════════════════════

import type { MarketStructure } from '@/lib/indicators/structure';
import { getAssetClass, getStopBounds, roundPrice } from '@/lib/market/instruments';

export type Direction = 'BUY' | 'SELL';

export interface LevelsInput {
  pair: string;
  direction: Direction;
  entry: number;
  /** ATR of the entry timeframe */
  atr: number;
  entryStructure: MarketStructure;
  /** Structure of the next timeframe up — used for targets */
  midStructure?: MarketStructure;
}

export interface TradeLevels {
  entry: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  takeProfit3: number;
  /** Reward/risk at each target */
  rr: [number, number, number];
  stopBasis: 'STRUCTURE' | 'ATR';
  /** Nearest opposing level that could block the move, if closer than 1R */
  obstacle?: { price: number; distanceR: number; kind: string };
  notes: string[];
}

const BUFFER_ATR = 0.15;

export function computeTradeLevels(input: LevelsInput): TradeLevels {
  const { pair, direction, entry, atr, entryStructure, midStructure } = input;
  if (!(entry > 0) || !(atr > 0)) throw new Error('computeTradeLevels: entry and ATR must be positive');

  const sign = direction === 'BUY' ? 1 : -1;
  const bounds = getStopBounds(getAssetClass(pair));
  const minDist = bounds.min * atr;
  const maxDist = bounds.max * atr;
  const notes: string[] = [];

  // ── Stop: behind the nearest protective structure within [min, max] ATR ──
  const protective: number[] = [];
  for (const s of entryStructure.swings) {
    if (direction === 'BUY' && s.type === 'LOW' && s.price < entry) protective.push(s.price);
    if (direction === 'SELL' && s.type === 'HIGH' && s.price > entry) protective.push(s.price);
  }
  for (const ob of entryStructure.orderBlocks) {
    if (ob.mitigated) continue;
    if (direction === 'BUY' && ob.type === 'BULLISH' && ob.low < entry) protective.push(ob.low);
    if (direction === 'SELL' && ob.type === 'BEARISH' && ob.high > entry) protective.push(ob.high);
  }

  const candidates = protective
    .map((p) => ({ p, dist: Math.abs(entry - p) + BUFFER_ATR * atr }))
    .filter((c) => c.dist >= minDist && c.dist <= maxDist)
    .sort((a, b) => a.dist - b.dist);

  let riskDist: number;
  let stopBasis: TradeLevels['stopBasis'];
  if (candidates.length > 0) {
    riskDist = candidates[0].dist;
    stopBasis = 'STRUCTURE';
  } else {
    riskDist = bounds.fallback * atr;
    stopBasis = 'ATR';
    notes.push('No clean structural stop within range — stop placed at a volatility (ATR) distance.');
  }

  const stopLoss = entry - sign * riskDist;

  // ── Targets: 1.5R, 2.5R, then opposing liquidity if it lies beyond 2.5R ──
  const tp1 = entry + sign * 1.5 * riskDist;
  const tp2 = entry + sign * 2.5 * riskDist;

  const opposing: { price: number; kind: string }[] = [];
  for (const st of [entryStructure, midStructure].filter(Boolean) as MarketStructure[]) {
    for (const lz of st.liquidity) {
      if (lz.swept) continue;
      if (direction === 'BUY' && lz.type === 'BSL' && lz.price > entry) opposing.push({ price: lz.price, kind: 'buy-side liquidity' });
      if (direction === 'SELL' && lz.type === 'SSL' && lz.price < entry) opposing.push({ price: lz.price, kind: 'sell-side liquidity' });
    }
    for (const ob of st.orderBlocks) {
      if (ob.mitigated) continue;
      if (direction === 'BUY' && ob.type === 'BEARISH' && ob.low > entry) opposing.push({ price: ob.low, kind: 'bearish order block' });
      if (direction === 'SELL' && ob.type === 'BULLISH' && ob.high < entry) opposing.push({ price: ob.high, kind: 'bullish order block' });
    }
  }
  const byDistance = opposing
    .map((o) => ({ ...o, distanceR: Math.abs(o.price - entry) / riskDist }))
    .sort((a, b) => a.distanceR - b.distanceR);

  const liquidityTarget = byDistance.find((o) => o.kind.includes('liquidity') && o.distanceR > 2.5 && o.distanceR <= 6);
  const tp3 = liquidityTarget ? liquidityTarget.price : entry + sign * 4 * riskDist;

  const nearest = byDistance[0];
  const obstacle = nearest && nearest.distanceR < 1 ? { price: nearest.price, distanceR: nearest.distanceR, kind: nearest.kind } : undefined;
  if (obstacle) {
    notes.push(`Opposing ${obstacle.kind} only ${obstacle.distanceR.toFixed(2)}R away may cap the move before TP1.`);
  }

  const r = (p: number) => roundPrice(pair, p);
  const out = {
    entry: r(entry),
    stopLoss: r(stopLoss),
    takeProfit1: r(tp1),
    takeProfit2: r(tp2),
    takeProfit3: r(tp3),
  };
  const risk = Math.abs(out.entry - out.stopLoss) || riskDist;
  const rr = [out.takeProfit1, out.takeProfit2, out.takeProfit3].map((t) => Number((Math.abs(t - out.entry) / risk).toFixed(2))) as [
    number,
    number,
    number,
  ];

  return { ...out, rr, stopBasis, obstacle, notes };
}

/** Sanity checks that must hold for any tradable signal. */
export function validateLevels(direction: Direction, l: Pick<TradeLevels, 'entry' | 'stopLoss' | 'takeProfit1' | 'takeProfit2' | 'takeProfit3'>): string | null {
  const s = direction === 'BUY' ? 1 : -1;
  if (s * (l.entry - l.stopLoss) <= 0) return 'Stop loss is on the wrong side of entry';
  if (s * (l.takeProfit1 - l.entry) <= 0) return 'TP1 is on the wrong side of entry';
  if (s * (l.takeProfit2 - l.takeProfit1) < 0 || s * (l.takeProfit3 - l.takeProfit2) < 0) return 'Targets are not in order';
  const rr1 = Math.abs(l.takeProfit1 - l.entry) / Math.abs(l.entry - l.stopLoss);
  if (rr1 < 1.4) return `TP1 reward/risk ${rr1.toFixed(2)} is below 1.4`;
  return null;
}
