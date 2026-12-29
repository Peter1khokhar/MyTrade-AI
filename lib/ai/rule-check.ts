// ═══════════════════════════════════════════════════════════
// Rule check — the same 10-point checklist the AI fills in, measured
// from the candles in code. It costs nothing, so it runs first: the AI
// is only asked about setups that could actually qualify, and it can
// never score a factor the chart does not show.
// ═══════════════════════════════════════════════════════════

import type { MarketStructure } from '@/lib/indicators/structure';
import { calculateEMA, type OHLCBar, type analyzeAllIndicators } from '@/lib/indicators/technical';
import type { ConfluenceKey } from '@/lib/ai/signal-schema';

export type Side = 'BUY' | 'SELL';

export interface RuleFrame {
  bars: OHLCBar[];
  ind: ReturnType<typeof analyzeAllIndicators>;
  structure: MarketStructure;
}

/** A break or sweep older than this many entry candles is no longer a fresh setup. */
const FRESH_BARS = 10;

export function checkRules(side: Side, price: number, frames: [RuleFrame, RuleFrame, RuleFrame], killzoneScore: number): Record<ConfluenceKey, number> {
  const [htf, mid, entry] = frames;
  const dir = side === 'BUY' ? 'BULLISH' : 'BEARISH';
  const s = side === 'BUY' ? 1 : -1;
  const atr = entry.ind.atr || Number.EPSILON;
  const last = entry.bars.length - 1;

  const bias = (f: RuleFrame) => (f.structure.bias === dir ? 1 : f.structure.bias === 'NEUTRAL' ? 0.5 : 0);
  const near = (zone: { high: number; low: number }, within: number) => {
    const gap = price > zone.high ? price - zone.high : price < zone.low ? zone.low - price : 0;
    return gap <= within * atr;
  };

  const lastEvent = entry.structure.events[entry.structure.events.length - 1];
  const entryTFSetup = lastEvent?.direction !== dir ? 0 : last - lastEvent.breakIndex <= FRESH_BARS ? 1 : 0.5;

  // Stops taken below a low (for a buy) or above a high (for a sell) in the last few candles.
  const sweptType = side === 'BUY' ? 'SSL' : 'BSL';
  const swept = entry.structure.liquidity.some((z) => {
    if (z.type !== sweptType) return false;
    for (let i = Math.max(z.index + 1, last - FRESH_BARS); i <= last; i++) {
      const b = entry.bars[i];
      if (side === 'BUY' ? b.low < z.price && b.close > z.price : b.high > z.price && b.close < z.price) return true;
    }
    return false;
  });
  const targetAhead = [entry.structure, mid.structure].some((st) =>
    st.liquidity.some((z) => !z.swept && z.type !== sweptType && s * (z.price - price) > atr)
  );

  return {
    killzone: killzoneScore,
    htfBias: bias(htf),
    midTFConfirm: bias(mid),
    entryTFSetup,
    orderBlock: entry.structure.orderBlocks.some((o) => !o.mitigated && o.type === dir && near(o, 0.5)) ? 1 : 0,
    fvg: entry.structure.fvgs.some((g) => !g.filled && g.type === dir && near(g, 1)) ? 1 : 0,
    liquidity: (swept ? 0.5 : 0) + (targetAhead ? 0.5 : 0),
    volume: entry.ind.volumeSpike.ratio >= 1.5 ? 1 : entry.ind.volumeSpike.ratio >= 1 ? 0.5 : 0,
    trendAlign: Number((frames.filter((f) => f.ind.trend.direction === dir).length / 3).toFixed(2)),
    vwap: s * (price - entry.ind.vwap) > 0 ? 1 : 0,
  };
}

export interface TrendFilter {
  /** Side of the 200-candle average price is on. This is the only side worth trading. */
  side: Side;
  ema200: number;
  /** The last closed candle closed beyond the previous 20-candle range, in the trend direction. */
  breakout: boolean;
  /** The range edge the last candle was measured against */
  level: number;
  /** The close needed for the next breakout */
  trigger: number;
}

const BREAKOUT_BARS = 20;

/** Null when there is not enough history for a 200-candle average. */
export function getTrendFilter(bars: OHLCBar[], price: number): TrendFilter | null {
  if (bars.length < 220) return null;
  const ema200 = calculateEMA(bars.map((b) => b.close), 200);
  const side: Side = price > ema200 ? 'BUY' : 'SELL';
  const edge = (range: OHLCBar[]) => (side === 'BUY' ? Math.max(...range.map((b) => b.high)) : Math.min(...range.map((b) => b.low)));
  const last = bars[bars.length - 1].close;
  const level = edge(bars.slice(-BREAKOUT_BARS - 1, -1));
  return { side, ema200, level, breakout: side === 'BUY' ? last > level : last < level, trigger: edge(bars.slice(-BREAKOUT_BARS)) };
}
