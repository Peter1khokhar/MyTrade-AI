// ═══════════════════════════════════════════════════════════
// Playbook — reads what kind of market this is and which strategy's
// setup is on the chart right now. Closed candles only, no AI, free.
// ═══════════════════════════════════════════════════════════

import type { Side } from '@/lib/ai/rule-check';
import { calculateATR, calculateEMA, calculateRSI, type OHLCBar } from '@/lib/indicators/technical';
import type { AssetClass } from '@/lib/market/instruments';

export type MarketState = 'BREAKOUT_UP' | 'BREAKOUT_DOWN' | 'TREND_UP' | 'TREND_DOWN' | 'RANGE' | 'MIXED';
export type StrategyId = 'TREND_PULLBACK' | 'BREAKOUT_RETEST' | 'RANGE_FADE' | 'LIQUIDITY_SWEEP';

export interface StrategySetup {
  id: StrategyId;
  side: Side;
  /** What was seen on the chart, in plain English */
  seen: string;
}

export interface MarketRead {
  state: MarketState;
  /** Trend strength, 0-100. Under 20 the market is mostly going sideways. */
  adx: number;
  /** Every strategy with a setup on the last closed candle */
  setups: StrategySetup[];
}

export const STATE_LABEL: Record<MarketState, string> = {
  BREAKOUT_UP: 'Breaking out upwards',
  BREAKOUT_DOWN: 'Breaking out downwards',
  TREND_UP: 'Trending up',
  TREND_DOWN: 'Trending down',
  RANGE: 'Moving sideways',
  MIXED: 'No clear trend or range',
};

export const STRATEGY_LABEL: Record<StrategyId, string> = {
  TREND_PULLBACK: 'Trend pullback',
  BREAKOUT_RETEST: 'Breakout retest',
  RANGE_FADE: 'Range reversal',
  LIQUIDITY_SWEEP: 'Liquidity sweep (SMC)',
};

const LOOKBACK = 20;
const TREND_ADX = 20;
export const PLAYBOOK_MIN_BARS = 220;

/** Wilder's average directional index. */
export function calculateADX(bars: OHLCBar[], period = 14): number {
  if (bars.length < period * 2) return 0;
  let tr = 0, up = 0, down = 0, adx = 0;
  for (let i = 1; i < bars.length; i++) {
    const b = bars[i], p = bars[i - 1];
    const rise = b.high - p.high;
    const fall = p.low - b.low;
    tr += (Math.max(b.high - b.low, Math.abs(b.high - p.close), Math.abs(b.low - p.close)) - tr) / period;
    up += ((rise > fall && rise > 0 ? rise : 0) - up) / period;
    down += ((fall > rise && fall > 0 ? fall : 0) - down) / period;
    adx += ((up + down > 0 ? (100 * Math.abs(up - down)) / (up + down) : 0) - adx) / period;
  }
  return adx;
}

/**
 * @param bars closed candles of the signal timeframe
 * @param higher closed candles of the next timeframe up, used for the main direction
 * Null when there is not enough history for a 200-candle average.
 */
export function readMarket(bars: OHLCBar[], higher: OHLCBar[]): MarketRead | null {
  if (bars.length < PLAYBOOK_MIN_BARS || higher.length < 50) return null;

  const n = bars.length - 1;
  const last = bars[n];
  const closes = bars.map((b) => b.close);
  const ema20 = calculateEMA(closes, 20);
  const ema50 = calculateEMA(closes, 50);
  const ema200 = calculateEMA(closes, 200);
  const atr = calculateATR(bars);
  const adx = calculateADX(bars);
  // Edge of the `len` candles before candle i
  const top = (i: number, len: number) => Math.max(...bars.slice(i - len, i).map((b) => b.high));
  const bottom = (i: number, len: number) => Math.min(...bars.slice(i - len, i).map((b) => b.low));

  const stack = ema20 > ema50 && ema50 > ema200 ? 1 : ema20 < ema50 && ema50 < ema200 ? -1 : 0;
  const state: MarketState =
    last.close > top(n, LOOKBACK)
      ? 'BREAKOUT_UP'
      : last.close < bottom(n, LOOKBACK)
        ? 'BREAKOUT_DOWN'
        : adx < TREND_ADX
          ? 'RANGE'
          : stack > 0
            ? 'TREND_UP'
            : stack < 0
              ? 'TREND_DOWN'
              : 'MIXED';

  const setups: StrategySetup[] = [];
  const s = higher[higher.length - 1].close > calculateEMA(higher.map((b) => b.close), 50) ? 1 : -1;
  const side: Side = s > 0 ? 'BUY' : 'SELL';
  const withTrend = s * (last.close - last.open) > 0;

  // Trend: price dipped to the 20 EMA against the trend and closed back in its direction.
  if (adx >= TREND_ADX && stack === s && withTrend && s * (last.close - ema20) > 0 && (s > 0 ? last.low <= ema20 : last.high >= ema20)) {
    setups.push({ id: 'TREND_PULLBACK', side, seen: `price pulled back to the 20 EMA in ${s > 0 ? 'an uptrend' : 'a downtrend'} and turned back with it` });
  }

  // Breakout retest: broke the 20-candle range within 10 candles, came back to that level and held it.
  for (let k = n - 1; k >= n - 10; k--) {
    const level = s > 0 ? top(k, LOOKBACK) : bottom(k, LOOKBACK);
    if (s * (closes[k] - level) <= 0 || s * (closes[k - 1] - level) > 0) continue;
    const touched = s > 0 ? last.low <= level + 0.25 * atr : last.high >= level - 0.25 * atr;
    if (touched && withTrend && s * (last.close - level) > 0) {
      setups.push({ id: 'BREAKOUT_RETEST', side, seen: `price broke ${s > 0 ? 'above' : 'below'} its 20-candle range, came back to test that level and held it` });
    }
    break;
  }

  // Range: stretched outside the Bollinger Bands while there is no trend.
  if (adx < TREND_ADX) {
    const window = closes.slice(-20);
    const mean = window.reduce((a, b) => a + b, 0) / window.length;
    const band = 2 * Math.sqrt(window.reduce((a, b) => a + (b - mean) ** 2, 0) / window.length);
    const rsi = calculateRSI(closes, 14);
    if (last.low < mean - band && rsi < 35) setups.push({ id: 'RANGE_FADE', side: 'BUY', seen: 'price is stretched below the bottom of a sideways range' });
    if (last.high > mean + band && rsi > 65) setups.push({ id: 'RANGE_FADE', side: 'SELL', seen: 'price is stretched above the top of a sideways range' });
  }

  // SMC: stops beyond the 20-candle edge were taken, price closed back inside and then broke recent structure.
  for (let k = n - 1; k >= n - 6; k--) {
    const edge = s > 0 ? bottom(k, LOOKBACK) : top(k, LOOKBACK);
    const swept = (s > 0 ? bars[k].low < edge : bars[k].high > edge) && s * (closes[k] - edge) > 0;
    if (swept && s * (last.close - (s > 0 ? top(n, 4) : bottom(n, 4))) > 0) {
      setups.push({ id: 'LIQUIDITY_SWEEP', side, seen: `stops ${s > 0 ? 'below the recent low' : 'above the recent high'} were taken and price then broke back ${s > 0 ? 'up' : 'down'}` });
      break;
    }
  }

  return { state, adx: Math.round(adx), setups };
}

export interface StrategyPast {
  /** Share of trades that ended in profit */
  won: number;
  /** How often price was further in the trade's direction 10 candles later */
  chance: number;
  /** Average result in R (1R = the amount risked), after spread */
  avgR: number;
  trades: number;
  /** Enough trades, and clearly profitable in both the older and the newer half */
  proven: boolean;
}

/**
 * [won %, chance %, average R, trades], measured 2026-12-31 by running readMarket and the real
 * trade plan over Yahoo prices for all 16 markets (1h/4h: about two years, 1d: full history).
 * No AI review and no overnight fees. 15m and 30m have under three months of prices, so they are left out.
 */
const PAST: Record<string, Record<'FOREX' | 'OTHER', Record<StrategyId, Record<Side, [number, number, number, number]>>>> = {
  '1h': {
    FOREX: {
      TREND_PULLBACK: { BUY: [40, 51, -0.06, 1128], SELL: [41, 47, -0.04, 1024] },
      BREAKOUT_RETEST: { BUY: [39, 48, -0.09, 1642], SELL: [41, 51, -0.02, 1430] },
      RANGE_FADE: { BUY: [41, 53, -0.04, 646], SELL: [40, 46, -0.10, 772] },
      LIQUIDITY_SWEEP: { BUY: [39, 49, -0.10, 677], SELL: [39, 50, -0.05, 606] },
    },
    OTHER: {
      TREND_PULLBACK: { BUY: [39, 50, -0.08, 1165], SELL: [41, 44, -0.06, 946] },
      BREAKOUT_RETEST: { BUY: [42, 49, -0.04, 1594], SELL: [41, 46, -0.05, 1245] },
      RANGE_FADE: { BUY: [40, 53, -0.09, 442], SELL: [41, 49, -0.07, 626] },
      LIQUIDITY_SWEEP: { BUY: [40, 51, -0.04, 622], SELL: [41, 48, -0.02, 586] },
    },
  },
  '4h': {
    FOREX: {
      TREND_PULLBACK: { BUY: [40, 49, -0.05, 303], SELL: [40, 47, -0.02, 278] },
      BREAKOUT_RETEST: { BUY: [41, 49, -0.03, 380], SELL: [40, 50, -0.06, 305] },
      RANGE_FADE: { BUY: [43, 51, 0.09, 150], SELL: [36, 49, -0.11, 204] },
      LIQUIDITY_SWEEP: { BUY: [44, 51, 0.05, 217], SELL: [49, 52, 0.19, 183] },
    },
    OTHER: {
      TREND_PULLBACK: { BUY: [46, 51, 0.04, 274], SELL: [44, 54, 0.03, 227] },
      BREAKOUT_RETEST: { BUY: [43, 50, 0.01, 406], SELL: [39, 46, -0.13, 300] },
      RANGE_FADE: { BUY: [54, 54, 0.26, 105], SELL: [40, 47, -0.04, 195] },
      LIQUIDITY_SWEEP: { BUY: [49, 60, 0.21, 165], SELL: [37, 53, -0.10, 156] },
    },
  },
  '1d': {
    FOREX: {
      TREND_PULLBACK: { BUY: [37, 41, -0.12, 245], SELL: [44, 51, 0.01, 263] },
      BREAKOUT_RETEST: { BUY: [43, 48, 0, 393], SELL: [41, 47, -0.04, 391] },
      RANGE_FADE: { BUY: [47, 53, 0.09, 231], SELL: [41, 52, -0.04, 264] },
      LIQUIDITY_SWEEP: { BUY: [45, 48, 0.03, 199], SELL: [43, 46, -0.03, 198] },
    },
    OTHER: {
      TREND_PULLBACK: { BUY: [45, 54, 0.09, 591], SELL: [41, 46, -0.07, 281] },
      BREAKOUT_RETEST: { BUY: [51, 57, 0.21, 1180], SELL: [44, 45, -0.01, 532] },
      RANGE_FADE: { BUY: [46, 57, 0.10, 215], SELL: [31, 35, -0.26, 447] },
      LIQUIDITY_SWEEP: { BUY: [45, 55, 0.08, 434], SELL: [34, 41, -0.13, 205] },
    },
  },
};

export function strategyPast(timeframe: string, assetClass: AssetClass, setup: StrategySetup): StrategyPast | null {
  const row = PAST[timeframe]?.[assetClass === 'FOREX' ? 'FOREX' : 'OTHER'][setup.id][setup.side];
  if (!row) return null;
  const [won, chance, avgR, trades] = row;
  // The only one of the 48 combinations that held up in both halves with a large sample.
  const proven = timeframe === '1d' && assetClass !== 'FOREX' && setup.id === 'BREAKOUT_RETEST' && setup.side === 'BUY';
  return { won, chance, avgR, trades, proven };
}

/** Strategies that lost at least this much per trade are reported but never suggested. */
const TOO_WEAK = -0.1;

/** The setup with the best past result, and the ones left out because they kept losing. */
export function pickStrategy(read: MarketRead | null, timeframe: string, assetClass: AssetClass): {
  pick: { setup: StrategySetup; past: StrategyPast | null } | null;
  skipped: StrategySetup[];
} {
  const all = (read?.setups ?? []).map((setup) => ({ setup, past: strategyPast(timeframe, assetClass, setup) }));
  const usable = all.filter((x) => !x.past || x.past.avgR > TOO_WEAK).sort((a, b) => (b.past?.avgR ?? 0) - (a.past?.avgR ?? 0));
  return { pick: usable[0] ?? null, skipped: all.filter((x) => !usable.includes(x)).map((x) => x.setup) };
}
