// ═══════════════════════════════════════════════════════════
// AI desk — four timeframes, four strategies, one answer.
//   4H main trend → 1H structure → 15M setup → 5M entry
// Each strategy stands alone: it is never held back by another one's
// conditions. Closed candles only, plain rules, no AI request.
// ═══════════════════════════════════════════════════════════

import { calculateATR, calculateEMA, calculateRSI, type OHLCBar } from '@/lib/indicators/technical';
import { analyzeMarketStructure, type MarketStructure } from '@/lib/indicators/structure';
import { calculateADX, STRATEGY_LABEL, type StrategyId } from '@/lib/ai/playbook';
import { computeTradeLevels, validateLevels, type TradeLevels } from '@/lib/ai/signal-levels';
import { roundPrice } from '@/lib/market/instruments';
import type { Side } from '@/lib/ai/rule-check';

export type DeskDecision = 'BUY' | 'SELL' | 'CANDIDATE' | 'WAIT' | 'SKIP';
export type StepState = 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'READY' | 'FORMING' | 'NONE' | 'CONFIRMED' | 'PENDING';

export interface DeskCheck {
  label: string;
  ok: boolean;
}

export interface DeskScore {
  trend: number;
  structure: number;
  entry: number;
  momentum: number;
  volatility: number;
  risk: number;
}

/** Points available for each part of the score; they add up to 100. */
export const SCORE_WEIGHTS: DeskScore = { trend: 25, structure: 20, entry: 25, momentum: 10, volatility: 10, risk: 10 };
export const SCORE_LABEL: Record<keyof DeskScore, string> = {
  trend: '4H trend',
  structure: '1H structure',
  entry: 'Entry confirmation',
  momentum: 'Momentum',
  volatility: 'Market conditions',
  risk: 'Risk and spread',
};

const STRONG = 80;
const CANDIDATE = 70;
const WAIT = 60;

const EDGE = 20;
const RANGE_LEN = 40;
const RANGE_ADX = 20;
/** Spread may use up at most this share of the stop distance */
const MAX_SPREAD_SHARE = 0.15;
/** A 15M setup is stale after this long */
const SETUP_LIFE_SEC = 3600;

export const DESK_MIN_BARS = { h4: 200, h1: 60, m15: 210, m5: 30 };

/** Numbers taken from one timeframe. Kept separate so they are worked out once per candle. */
export interface FrameRead {
  bars: OHLCBar[];
  ema20: number;
  ema50: number;
  ema200: number;
  atr: number;
  adx: number;
  rsi: number;
  /** Current ATR against its own average over the last 100 candles */
  atrRatio: number;
  structure: MarketStructure;
}

export function readFrame(bars: OHLCBar[]): FrameRead {
  const closes = bars.map((b) => b.close);
  const atr = calculateATR(bars);
  const past = bars.slice(-100);
  const meanRange = past.reduce((a, b) => a + (b.high - b.low), 0) / (past.length || 1);
  return {
    bars,
    ema20: calculateEMA(closes, 20),
    ema50: calculateEMA(closes, 50),
    ema200: calculateEMA(closes, 200),
    atr,
    adx: calculateADX(bars),
    rsi: calculateRSI(closes, 14),
    atrRatio: meanRange > 0 ? atr / meanRange : 1,
    structure: analyzeMarketStructure(bars.slice(-150)),
  };
}

export interface DeskFrames {
  h4: FrameRead;
  h1: FrameRead;
  m15: FrameRead;
  m5: OHLCBar[];
}

export interface DeskIdea {
  strategy: StrategyId;
  strategyName: string;
  side: Side;
  score: number;
  parts: DeskScore;
  /** The 15M pattern itself is on the chart */
  setupReady: boolean;
  checks: DeskCheck[];
}

export interface DeskRead {
  decision: DeskDecision;
  /** Direction being watched, even when the answer is WAIT */
  side: Side;
  strategy: StrategyId;
  strategyName: string;
  score: number;
  parts: DeskScore;
  headline: string;
  reason: string;
  steps: { tf: string; label: string; state: StepState }[];
  confirmations: string[];
  missing: string[];
  invalidation: string;
  levels: TradeLevels | null;
  /** Unix seconds */
  candleTime: number;
  expiresAt: number;
  indicators: { rsi: number; adx: number; atr: number; ema20: number; ema50: number; ema200: number };
  /** Best score of each strategy right now */
  ideas: { strategy: StrategyId; strategyName: string; side: Side; score: number; setupReady: boolean }[];
}

const sideOf = (s: 1 | -1): Side => (s > 0 ? 'BUY' : 'SELL');
const upDown = (s: 1 | -1) => (s > 0 ? 'bullish' : 'bearish');

function trendOf(h4: FrameRead): 1 | -1 | 0 {
  const gap = h4.ema50 - h4.ema200;
  return Math.abs(gap) < 0.25 * h4.atr ? 0 : gap > 0 ? 1 : -1;
}

interface Pattern {
  ready: boolean;
  confirmed: boolean;
  checks: DeskCheck[];
}

/** Strategy A: price dips to the 20 or 50 EMA inside a trend and turns back with it. */
function trendPullback(f: DeskFrames, s: 1 | -1): Pattern {
  const { bars, ema20, ema50, atr } = f.m15;
  const last = bars[bars.length - 1];
  const reach = (b: OHLCBar) => (s > 0 ? b.low : b.high);
  const near = bars.slice(-3).some((b) => [ema20, ema50].some((e) => Math.abs(reach(b) - e) <= 0.3 * atr || (s * (reach(b) - e) <= 0 && s * (b.close - e) > 0)));
  const holds = s * (last.close - ema50) > 0;
  const confirmed = near && s * (last.close - last.open) > 0 && s * (last.close - ema20) > 0;
  return {
    ready: near && holds && trendOf(f.h4) === s,
    confirmed,
    checks: [
      { label: `4H 50 EMA ${s > 0 ? 'above' : 'below'} the 200 EMA`, ok: trendOf(f.h4) === s },
      { label: `1H structure is ${upDown(s)}`, ok: bias(f.h1) === s },
      { label: '15M price pulled back to the 20 or 50 EMA', ok: near && holds },
      { label: `15M candle closed back ${s > 0 ? 'up' : 'down'}`, ok: confirmed },
    ],
  };
}

/** Strategy B: a candle closes past a known level, price comes back to it and it holds. */
function breakoutRetest(f: DeskFrames, s: 1 | -1): Pattern {
  const { bars, atr } = f.m15;
  const n = bars.length - 1;
  const last = bars[n];
  let broke = false, touched = false, held = false;
  for (let k = n - 1; k >= n - 12 && k > EDGE; k--) {
    const before = bars.slice(k - EDGE, k);
    const level = s > 0 ? Math.max(...before.map((b) => b.high)) : Math.min(...before.map((b) => b.low));
    // A close, not only a wick, and the first one past the level.
    if (s * (bars[k].close - level) <= 0 || s * (bars[k - 1].close - level) > 0) continue;
    broke = bars.slice(k + 1).every((b) => s * (b.close - level) > -0.5 * atr);
    touched = broke && bars.slice(k + 1).some((b) => s * ((s > 0 ? b.low : b.high) - level) <= 0.25 * atr);
    held = touched && s * (last.close - level) > 0 && s * (last.close - last.open) > 0;
    break;
  }
  return {
    ready: touched,
    confirmed: held,
    checks: [
      { label: `15M candle closed ${s > 0 ? 'above resistance' : 'below support'}`, ok: broke },
      { label: 'Price came back to test that level', ok: touched },
      { label: `Level held with a ${upDown(s)} candle`, ok: held },
      { label: `4H trend is not against it`, ok: trendOf(f.h4) !== -s },
    ],
  };
}

/** Strategy C: no trend, price at the edge of a sideways range and turning back inside. */
function rangeTrade(f: DeskFrames, s: 1 | -1): Pattern {
  const { bars, adx, rsi, atr } = f.m15;
  const last = bars[bars.length - 1];
  const box = bars.slice(-RANGE_LEN);
  const high = Math.max(...box.map((b) => b.high));
  const low = Math.min(...box.map((b) => b.low));
  const size = high - low;
  const touches = (edge: number, pick: (b: OHLCBar) => number) => box.filter((b) => Math.abs(pick(b) - edge) <= 0.15 * size).length;
  const isRange = adx < RANGE_ADX && size > 2.5 * atr && touches(high, (b) => b.high) >= 2 && touches(low, (b) => b.low) >= 2;
  const atEdge = s > 0 ? last.low <= low + 0.2 * size : last.high >= high - 0.2 * size;
  const stretched = s > 0 ? rsi <= 40 : rsi >= 60;
  const turned = s * (last.close - last.open) > 0;
  return {
    ready: isRange && atEdge,
    confirmed: isRange && atEdge && stretched && turned,
    checks: [
      { label: '15M market is moving sideways (low ADX)', ok: isRange },
      { label: `Price is at the ${s > 0 ? 'bottom' : 'top'} of the range`, ok: atEdge },
      { label: `RSI is ${s > 0 ? 'low (40 or less)' : 'high (60 or more)'}`, ok: stretched },
      { label: `15M candle turned ${s > 0 ? 'up' : 'down'}`, ok: turned },
    ],
  };
}

/** Strategy D: stops are taken, structure shifts, and price leaves a gap or order block to lean on. */
function smartMoney(f: DeskFrames, s: 1 | -1): Pattern {
  const { bars, structure } = f.m15;
  const n = bars.length - 1;
  const last = bars[n];
  const offset = bars.length - Math.min(150, bars.length);
  let sweptAt = -1;
  for (let k = n; k >= n - 12 && k > EDGE; k--) {
    const before = bars.slice(k - EDGE, k);
    const edge = s > 0 ? Math.min(...before.map((b) => b.low)) : Math.max(...before.map((b) => b.high));
    if (s * ((s > 0 ? bars[k].low : bars[k].high) - edge) < 0 && s * (bars[k].close - edge) > 0) {
      sweptAt = k;
      break;
    }
  }
  const dir = s > 0 ? 'BULLISH' : 'BEARISH';
  const shifted = sweptAt >= 0 && structure.events.some((e) => e.direction === dir && e.breakIndex + offset >= sweptAt);
  const zone = structure.fvgs.some((g) => g.type === dir && !g.filled && g.index + offset >= sweptAt - 1) || structure.orderBlocks.some((o) => o.type === dir && !o.mitigated);
  const confirmed = shifted && zone && s * (last.close - last.open) > 0;
  return {
    ready: shifted,
    confirmed,
    checks: [
      { label: `Stops ${s > 0 ? 'below a recent low' : 'above a recent high'} were swept`, ok: sweptAt >= 0 },
      { label: `Structure then broke ${s > 0 ? 'up' : 'down'} (BOS or CHoCH)`, ok: shifted },
      { label: 'Fair value gap or order block in place', ok: sweptAt >= 0 && zone },
      { label: `15M candle confirms ${s > 0 ? 'up' : 'down'}`, ok: confirmed },
    ],
  };
}

const MODULES: Record<StrategyId, (f: DeskFrames, s: 1 | -1) => Pattern> = {
  TREND_PULLBACK: trendPullback,
  BREAKOUT_RETEST: breakoutRetest,
  RANGE_FADE: rangeTrade,
  LIQUIDITY_SWEEP: smartMoney,
};

function bias(frame: FrameRead): 1 | -1 | 0 {
  return frame.structure.bias === 'BULLISH' ? 1 : frame.structure.bias === 'BEARISH' ? -1 : 0;
}

/** The last closed 5M candle closed past the candle before it, in the trade's direction. */
function triggered(m5: OHLCBar[], s: 1 | -1): boolean {
  const last = m5[m5.length - 1];
  const prev = m5[m5.length - 2];
  return s * (last.close - last.open) > 0 && s * (last.close - (s > 0 ? prev.high : prev.low)) > 0;
}

/**
 * @param price live price
 * @param spread live spread in price units
 */
export function readDesk(pair: string, f: DeskFrames, price: number, spread: number): DeskRead {
  const { h4, h1, m15 } = f;
  const trend = trendOf(h4);
  const h1Bias = bias(h1);

  const plan = (s: 1 | -1): { levels: TradeLevels | null; ok: boolean } => {
    try {
      const levels = computeTradeLevels({ pair, direction: sideOf(s), entry: price, atr: m15.atr, entryStructure: m15.structure, midStructure: h1.structure });
      if (validateLevels(sideOf(s), levels)) return { levels: null, ok: false };
      return { levels, ok: spread <= MAX_SPREAD_SHARE * Math.abs(levels.entry - levels.stopLoss) };
    } catch {
      return { levels: null, ok: false };
    }
  };
  const plans = { BUY: plan(1), SELL: plan(-1) };

  const ideas: (DeskIdea & { all: boolean })[] = [];
  for (const id of Object.keys(MODULES) as StrategyId[]) {
    for (const s of [1, -1] as const) {
      const p = MODULES[id](f, s);
      const isRange = id === 'RANGE_FADE';
      const trigger = triggered(f.m5, s);
      const riskOk = plans[sideOf(s)].ok;
      const calm = m15.atrRatio >= 0.6 && m15.atrRatio <= 2;
      const parts: DeskScore = {
        trend: trend === s ? 25 : trend === 0 ? 12 : 0,
        // In a range the structure that matters is the range itself.
        structure: (isRange ? p.checks[0].ok : h1Bias === s) ? 20 : h1Bias === 0 ? 8 : 0,
        entry: (p.confirmed ? 15 : 0) + (p.ready && trigger ? 10 : 0),
        momentum: (isRange ? p.checks[2].ok : s * (m15.rsi - 50) > 0) ? 10 : 0,
        volatility: calm ? (isRange === m15.adx < RANGE_ADX ? 10 : 5) : 0,
        risk: riskOk ? 10 : 0,
      };
      const checks = [
        ...p.checks,
        { label: `5M candle triggers the entry ${s > 0 ? 'up' : 'down'}`, ok: trigger },
        { label: 'Spread and stop distance are acceptable', ok: riskOk },
      ];
      ideas.push({
        strategy: id,
        strategyName: STRATEGY_LABEL[id],
        side: sideOf(s),
        score: Object.values(parts).reduce((a, b) => a + b, 0),
        parts,
        setupReady: p.ready,
        checks,
        all: checks.every((c) => c.ok),
      });
    }
  }

  // A pattern that is on the chart always beats a higher score with nothing to trade.
  const rank = (i: (typeof ideas)[number]) => (i.all ? 2000 : 0) + (i.setupReady ? 1000 : 0) + i.score;
  ideas.sort((a, b) => rank(b) - rank(a));
  const best = ideas[0];
  const s: 1 | -1 = best.side === 'BUY' ? 1 : -1;
  const { levels, ok: riskOk } = plans[best.side];

  const decision: DeskDecision =
    best.all && riskOk && best.score >= STRONG
      ? best.side
      : best.setupReady && riskOk && best.score >= CANDIDATE
        ? 'CANDIDATE'
        : best.score >= WAIT
          ? 'WAIT'
          : 'SKIP';

  const missing = best.checks.filter((c) => !c.ok).map((c) => c.label);
  const confirmations = best.checks.filter((c) => c.ok).map((c) => c.label);
  // The pattern is complete but the bigger picture does not back it: say what holds the score down.
  if (missing.length === 0 && best.score < STRONG) {
    if (best.parts.trend < SCORE_WEIGHTS.trend) missing.push(`4H trend in favour of a ${best.side === 'BUY' ? 'buy' : 'sell'}`);
    if (best.parts.structure < SCORE_WEIGHTS.structure) missing.push(`1H structure in favour of a ${best.side === 'BUY' ? 'buy' : 'sell'}`);
    if (best.parts.momentum === 0) missing.push('Momentum in the same direction');
    if (best.parts.volatility < SCORE_WEIGHTS.volatility) missing.push('Better market conditions for this strategy');
  }
  const trigger = triggered(f.m5, s);
  const patternConfirmed = best.parts.entry >= 15;
  const word = s > 0 ? 'buy' : 'sell';
  const lastBar = m15.bars[m15.bars.length - 1];
  const candleTime = (lastBar.time ?? 0) + 900;
  const stop = levels ? roundPrice(pair, levels.stopLoss) : null;

  const headline =
    decision === best.side
      ? `${best.strategyName}: ready to ${word}`
      : decision === 'CANDIDATE'
        ? 'Confirmation pending'
        : decision === 'WAIT'
          ? best.setupReady ? 'Setup is weak, keep watching' : 'No setup yet, keep watching'
          : 'Nothing to trade here';
  const lower = (t: string) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
  const reason =
    decision === best.side
      ? `Every rule of the ${lower(best.strategyName)} strategy is met.`
      : `Closest is a ${lower(best.strategyName)} ${word}. Still needed: ${missing.length ? missing.slice(0, 3).map(lower).join('; ') : `a score of ${STRONG} (now ${best.score})`}.`;

  const seen = new Set<StrategyId>();
  return {
    decision,
    side: best.side,
    strategy: best.strategy,
    strategyName: best.strategyName,
    score: best.score,
    parts: best.parts,
    headline,
    reason,
    steps: [
      { tf: '4H', label: 'Trend', state: trend > 0 ? 'BULLISH' : trend < 0 ? 'BEARISH' : 'NEUTRAL' },
      { tf: '1H', label: 'Structure', state: h1Bias > 0 ? 'BULLISH' : h1Bias < 0 ? 'BEARISH' : 'NEUTRAL' },
      { tf: '15M', label: 'Setup', state: patternConfirmed ? 'READY' : best.setupReady ? 'FORMING' : 'NONE' },
      { tf: '5M', label: 'Entry', state: best.setupReady && trigger ? 'CONFIRMED' : 'PENDING' },
    ],
    confirmations,
    missing,
    invalidation: stop ? `If price ${s > 0 ? 'falls' : 'rises'} to ${stop}, this ${word} idea is wrong. That is where the stop goes.` : 'No safe stop could be placed, so there is no trade.',
    levels: decision === 'SKIP' || decision === 'WAIT' ? null : levels,
    candleTime,
    expiresAt: candleTime + SETUP_LIFE_SEC,
    indicators: { rsi: Math.round(m15.rsi), adx: Math.round(m15.adx), atr: m15.atr, ema20: m15.ema20, ema50: m15.ema50, ema200: m15.ema200 },
    ideas: ideas
      .filter((i) => !seen.has(i.strategy) && !!seen.add(i.strategy))
      .map(({ strategy, strategyName, side, score, setupReady }) => ({ strategy, strategyName, side, score, setupReady })),
  };
}

/** Rejects candles that cannot be right. Returns the reason, or null when they are usable. */
export function checkCandles(bars: OHLCBar[], barSeconds: number, minBars: number, nowSec: number, alwaysOpen: boolean): string | null {
  if (bars.length < minBars) return 'not enough candles';
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    if (!(b.low > 0) || b.high < Math.max(b.open, b.close) || b.low > Math.min(b.open, b.close)) return 'broken candle prices';
    if (i > 0 && b.time! <= bars[i - 1].time!) return 'candles out of order';
  }
  const age = nowSec - (bars[bars.length - 1].time! + barSeconds);
  // Weekends and holidays leave gaps, so only a market that never closes is held to the strict limit.
  if (age > barSeconds * 3 + (alwaysOpen ? 600 : 3 * 3600)) return 'candles are out of date';
  return null;
}
