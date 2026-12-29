// ═══════════════════════════════════════════════════════════
// Signal engine — data → indicators/structure → AI verdict → gated,
// deterministic trade plan. Shared by manual generation and the scanner.
// ═══════════════════════════════════════════════════════════

import { getSingleTick, getDeltaPair, getOHLC, getOHLCWithVolume, closedBarsOnly } from '@/lib/market/biquote';
import { analyzeAllIndicators, type OHLCBar } from '@/lib/indicators/technical';
import { analyzeMarketStructure } from '@/lib/indicators/structure';
import { getKillzoneInfo, type KillzoneInfo } from '@/lib/indicators/killzone';
import { buildICTSMCPrompt, type FrameContext } from '@/lib/ai/prompts/ict-smc';
import { createHash } from 'node:crypto';
import { generateJson, AiProviderError } from '@/lib/ai/model';
import { checkRules, getTrendFilter, type RuleFrame } from '@/lib/ai/rule-check';
import { CONFLUENCE_KEYS, parseAiVerdict, scoreConfluence, type AiVerdict, type ConfluenceKey } from '@/lib/ai/signal-schema';
import { computeTradeLevels, validateLevels, type TradeLevels } from '@/lib/ai/signal-levels';
import { getAssetClass, ignoresKillzones, roundPrice, getPipSize } from '@/lib/market/instruments';

export type SignalTimeframe = '15m' | '30m' | '1h' | '4h' | '1d';

/** Higher-timeframe → middle → entry stack for each signal timeframe. */
export const TIMEFRAME_STACK: Record<SignalTimeframe, [string, string, string]> = {
  '15m': ['4h', '1h', '15m'],
  '30m': ['4h', '1h', '30m'],
  '1h': ['1d', '4h', '1h'],
  '4h': ['1wk', '1d', '4h'],
  '1d': ['1mo', '1wk', '1d'],
};

/** How long a trade may stay open before it is closed as TIMEOUT. */
export const MAX_HOLD_HOURS: Record<SignalTimeframe, number> = {
  '15m': 6,
  '30m': 12,
  '1h': 36,
  '4h': 120,
  '1d': 480,
};

export const MIN_QUALITY = Number(process.env.SIGNAL_MIN_QUALITY ?? 6);
const MIN_BARS = 50;

export interface EngineResult {
  pair: string;
  timeframe: SignalTimeframe;
  /** Final decision after gates. HOLD means: do not trade. */
  signal: 'BUY' | 'SELL' | 'HOLD';
  /** What the model leaned towards before gates (useful in the UI for HOLDs) */
  modelSignal: 'BUY' | 'SELL' | 'HOLD';
  confidence: number;
  qualityScore: number;
  qualityLabel: 'STRONG' | 'GOOD' | 'WEAK' | 'REJECT';
  levels: TradeLevels | null;
  verdict: AiVerdict;
  warnings: string[];
  holdReason?: string;
  killzone: KillzoneInfo;
  currentPrice: number;
  biases: { htf: string; mid: string; entry: string };
  stack: [string, string, string];
  largeMove: { possible: boolean; pips: number; reason: string };
}

export class EngineError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

/** Futures that Yahoo offers in place of a missing spot history. */
const YAHOO_FUTURES: Record<string, string> = { XAUUSD: 'GC=F', XAGUSD: 'SI=F', XCUUSD: 'HG=F', USOIL: 'CL=F', UKOIL: 'BZ=F' };

/** The spot feed emits a short Sunday-evening bar; fold it into Monday. */
function mergeSundays(bars: OHLCBar[]): OHLCBar[] {
  const out: OHLCBar[] = [];
  let sunday: OHLCBar | null = null;
  for (const b of bars) {
    const day = new Date(b.time! * 1000).getUTCDay();
    if (day === 0) sunday = b;
    else if (day !== 6) {
      out.push(sunday ? { ...b, open: sunday.open, high: Math.max(b.high, sunday.high), low: Math.min(b.low, sunday.low) } : b);
      sunday = null;
    }
  }
  return out;
}

function toWeeks(days: OHLCBar[]): OHLCBar[] {
  const out: OHLCBar[] = [];
  for (const d of days) {
    const time = Math.floor((d.time! / 86400 + 3) / 7) * 604800 - 3 * 86400; // Monday 00:00 UTC
    const w = out[out.length - 1];
    if (w?.time === time) {
      w.high = Math.max(w.high, d.high);
      w.low = Math.min(w.low, d.low);
      w.close = d.close;
    } else out.push({ ...d, time });
  }
  return out;
}

const scaleBars = (bars: OHLCBar[], k: number) =>
  bars.map((b) => ({ ...b, open: b.open * k, high: b.high * k, low: b.low * k, close: b.close * k }));

/**
 * Closed candles from the same feed as the live price, so structure, stops and entry
 * share one price series. That feed keeps too few intraday candles for a 200-candle
 * average, so older ones are added from Yahoo. Yahoo quotes futures for metals and
 * energy, which trade at a different price, so they are first shifted onto the spot
 * price using the candles both feeds have.
 */
export async function fetchBars(pair: string, interval: string, price: number, limit = 300): Promise<OHLCBar[]> {
  const cls = getAssetClass(pair);
  const yahooPair = YAHOO_FUTURES[getDeltaPair(pair)] ?? pair;
  const yahoo = async (): Promise<OHLCBar[]> => closedBarsOnly(await getOHLCWithVolume(yahooPair, interval, limit), interval);
  if (cls === 'CRYPTO' || cls === 'INDEX') return yahoo();

  let spot: OHLCBar[] = [];
  if (interval !== '1mo') {
    const weekly = interval === '1wk';
    spot = await getOHLC(pair, weekly ? '1d' : interval, weekly ? 500 : limit);
    if (weekly || interval === '1d') spot = mergeSundays(spot);
    if (weekly) spot = toWeeks(spot);
    spot = closedBarsOnly(spot, interval);
    if (spot.length >= (weekly ? MIN_BARS : 220)) return spot;
  }

  const older = await yahoo();
  if (older.length === 0) return spot;
  if (spot.length === 0) return scaleBars(older, yahooPair === pair ? 1 : price / older[older.length - 1].close);

  const byTime = new Map(spot.map((b) => [b.time, b.close]));
  const ratios = older
    .filter((b) => byTime.has(b.time))
    .map((b) => byTime.get(b.time)! / b.close)
    .sort((x, y) => x - y);
  if (ratios.length < 10) return spot;
  const k = ratios[Math.floor(ratios.length / 2)];
  return [...scaleBars(older.filter((b) => b.time! < spot[0].time!), k), ...spot].slice(-limit);
}

function label(q: number): EngineResult['qualityLabel'] {
  if (q >= 8) return 'STRONG';
  if (q >= 6) return 'GOOD';
  if (q >= 4) return 'WEAK';
  return 'REJECT';
}

export async function runSignalEngine(params: {
  pair: string;
  timeframe: SignalTimeframe;
  learningContext?: string;
  minQuality?: number;
}): Promise<EngineResult> {
  const { pair, timeframe, learningContext } = params;
  const minQuality = params.minQuality ?? MIN_QUALITY;
  const stack = TIMEFRAME_STACK[timeframe];
  const assetClass = getAssetClass(pair);
  const killzone = getKillzoneInfo();
  // Session timing matters for intraday entries, not for trades held for days.
  const killzoneApplies = !ignoresKillzones(assetClass) && timeframe !== '4h' && timeframe !== '1d';

  // ── Data ──
  const tick = await getSingleTick(pair);
  if (!tick || !(tick.price > 0)) throw new EngineError('Live price is unavailable for this instrument right now', 404);

  const uniqueTfs = [...new Set(stack)];
  const fetched = await Promise.all(uniqueTfs.map((tf) => fetchBars(pair, tf, tick.price)));
  const barsByTf = Object.fromEntries(uniqueTfs.map((tf, i) => [tf, fetched[i]]));

  for (const tf of stack) {
    if ((barsByTf[tf]?.length ?? 0) < MIN_BARS) {
      throw new EngineError(`Not enough ${tf} history for ${pair} (${barsByTf[tf]?.length ?? 0} candles)`, 404);
    }
  }

  const roles: FrameContext['role'][] = ['HTF', 'MID', 'ENTRY'];
  const frames = stack.map((tf, i) => {
    const bars = barsByTf[tf].slice(-150);
    return { role: roles[i], timeframe: tf, bars, ind: analyzeAllIndicators(bars), structure: analyzeMarketStructure(bars) };
  }) as [FrameContext & RuleFrame, FrameContext & RuleFrame, FrameContext & RuleFrame];
  const [htf, mid, entry] = frames;

  // Only crypto and index candles carry real traded volume here.
  const entryBars = barsByTf[stack[2]];
  const nonZeroVol = entryBars.filter((b) => (b.volume ?? 0) > 0).length / entryBars.length;
  const volumeReliable = (assetClass === 'CRYPTO' || assetClass === 'INDEX') && nonZeroVol > 0.8;
  const unavailable: ConfluenceKey[] = [];
  if (!volumeReliable) unavailable.push('volume', 'vwap');
  if (!killzoneApplies) unavailable.push('killzone');

  // ── Rule check (free) — decides whether the setup is worth an AI request ──
  const trend = getTrendFilter(barsByTf[stack[2]], tick.price);
  const side = trend?.side ?? 'BUY';
  const killzoneScore = !killzoneApplies || killzone.isKillzoneActive ? 1 : killzone.quality === 'AVOID' ? 0 : 0.5;
  const rules = checkRules(side, tick.price, frames, killzoneScore);
  const ruleQuality = scoreConfluence(rules, unavailable);

  let holdReason: string | undefined;
  if (!trend) {
    holdReason = `Not enough ${timeframe} history on ${pair} to judge the long-term trend.`;
  } else if (!trend.breakout) {
    holdReason = `No fresh breakout. The long-term ${timeframe} trend favours ${side === 'BUY' ? 'buying' : 'selling'}: wait for a ${timeframe} candle to close ${
      side === 'BUY' ? 'above' : 'below'
    } ${roundPrice(pair, trend.trigger)}.`;
  } else if (ruleQuality < minQuality) {
    holdReason = `${side === 'BUY' ? 'Upside' : 'Downside'} breakout found, but it graded ${ruleQuality}/10 — below the ${minQuality}/10 minimum for a trade.`;
  }

  // Build the trade plan before asking the AI: no point reviewing a setup that cannot be traded.
  let levels: TradeLevels | null = null;
  if (!holdReason) {
    try {
      levels = computeTradeLevels({
        pair,
        direction: side,
        entry: tick.price,
        atr: entry.ind.atr,
        entryStructure: entry.structure,
        midStructure: mid.structure,
      });
      const invalid = validateLevels(side, levels);
      if (invalid) throw new Error(invalid);
      if (levels.obstacle && ruleQuality - 1 < minQuality) {
        holdReason = `Breakout found, but opposing ${levels.obstacle.kind} at ${roundPrice(pair, levels.obstacle.price)} is too close. Setup graded ${ruleQuality - 1}/10 — below the ${minQuality}/10 minimum for a trade.`;
      }
    } catch (e) {
      holdReason = `Could not build a valid trade plan: ${(e as Error).message}`;
      levels = null;
    }
  }

  const ruleVerdict: AiVerdict = {
    signal: holdReason ? 'HOLD' : side,
    confidence: 100, // capped by the grade below
    strategy: 'Trend breakout',
    reason: `${htf.timeframe} structure is ${htf.structure.bias.toLowerCase()}, ${mid.timeframe} is ${mid.structure.bias.toLowerCase()} and ${entry.timeframe} is ${entry.structure.bias.toLowerCase()}. ${
      trend ? `Price is ${side === 'BUY' ? 'above' : 'below'} the 200-candle average at ${roundPrice(pair, trend.ema200)}.` : ''
    } RSI on ${entry.timeframe} is ${entry.ind.rsi.toFixed(0)}.`,
    bestTimeToEnter: holdReason ? '' : `Near the current price, while the ${timeframe} breakout holds.`,
    invalidation: '',
    warnings: [],
    confluenceBreakdown: rules,
  };

  // ── AI review ──
  let verdict = ruleVerdict;
  if (!holdReason && trend) {
    const prompt = buildICTSMCPrompt({
      pair,
      assetClass,
      signalTimeframe: timeframe,
      currentPrice: tick.price,
      changePct: tick.changePercent || 0,
      frames,
      killzone,
      killzoneApplies,
      volumeReliable,
      learningContext,
      candidate: { side, brokenLevel: trend.level, ema200: trend.ema200, scores: rules },
    });
    // The verdict only changes when a new candle closes, so everyone asking in between shares one reply.
    const lesson = learningContext ? createHash('sha1').update(learningContext).digest('hex').slice(0, 10) : 'none';
    const lastBar = entryBars[entryBars.length - 1].time;
    const cache = { key: `signal:${getDeltaPair(pair)}:${timeframe}:${lastBar}:${side}:${lesson}`, ttlSec: MAX_HOLD_HOURS[timeframe] * 3600 };
    try {
      const reply = parseAiVerdict(await generateJson(prompt, { cache, isValid: (t) => parseAiVerdict(t).ok }));
      if (!reply.ok) throw new AiProviderError(`invalid reply: ${reply.error}`, 502);
      verdict = reply.data;
      // The AI can mark a factor down, but not credit something the chart does not show.
      verdict.confluenceBreakdown = Object.fromEntries(
        CONFLUENCE_KEYS.map((k) => [k, Number(Math.min(rules[k], (rules[k] + reply.data.confluenceBreakdown[k]) / 2).toFixed(2))])
      ) as AiVerdict['confluenceBreakdown'];
      if (verdict.signal !== side) {
        verdict.signal = 'HOLD';
        holdReason = 'The rules found a breakout, but the AI review advised against it.';
      }
    } catch (e) {
      if (!(e instanceof AiProviderError)) throw e;
      console.error(`[engine] ${pair} ${timeframe}: AI review unavailable — ${e.message}`);
      ruleVerdict.warnings.push('AI review is unavailable right now. This signal comes from the rule check only.');
    }
  }

  // ── Gates ──
  const warnings = [...verdict.warnings];
  let quality = scoreConfluence(verdict.confluenceBreakdown, unavailable);
  let confidence = Math.round(verdict.confidence);
  let signal: EngineResult['signal'] = verdict.signal;

  if (signal !== 'HOLD') {
    // Measured by replaying these rules over past prices; see CLAUDE.md.
    if (assetClass === 'FOREX') warnings.push('These rules did not make money on forex pairs in past testing. Treat this as practice.');
    else if (timeframe !== '1d') warnings.push(`These rules showed no reliable profit on the ${timeframe} chart in past testing. The daily chart did better.`);

    if (killzoneApplies && killzone.quality === 'AVOID') warnings.push('Outside the main London / New York sessions — lower liquidity.');

    if (levels?.obstacle) quality = Math.max(0, quality - 1);
    if (levels) warnings.push(...levels.notes);

    if (!holdReason && quality < minQuality) {
      holdReason = `Setup graded ${quality}/10 — below the ${minQuality}/10 minimum for a trade.`;
    }
    if (holdReason) signal = 'HOLD';
  }

  // Fewer than half of these trades won in past testing, so confidence stays modest.
  confidence = Math.max(0, Math.min(confidence, 25 + quality * 4));

  const pip = getPipSize(pair);
  const extended = levels ? Math.abs(levels.takeProfit3 - levels.entry) : 0;

  return {
    pair,
    timeframe,
    signal,
    modelSignal: verdict.signal,
    confidence,
    qualityScore: quality,
    qualityLabel: label(quality),
    levels: signal === 'HOLD' ? null : levels,
    verdict,
    warnings: [...new Set(warnings)].slice(0, 8),
    holdReason,
    killzone,
    currentPrice: roundPrice(pair, tick.price),
    biases: { htf: htf.structure.bias, mid: mid.structure.bias, entry: entry.structure.bias },
    stack,
    largeMove: {
      possible: !!levels && levels.rr[2] >= 4,
      pips: Math.round(extended / pip),
      reason: levels && levels.rr[2] >= 4 ? `Final target sits at resting liquidity ${levels.rr[2]}R away.` : '',
    },
  };
}

/** Shape persisted to the Signal collection. */
export function toSignalDoc(r: EngineResult) {
  const l = r.levels;
  return {
    pair: r.pair,
    timeframe: r.timeframe,
    signal: r.signal,
    confidence: r.confidence,
    qualityScore: r.qualityScore,
    entryPrice: l?.entry ?? r.currentPrice,
    stopLoss: l?.stopLoss ?? 0,
    takeProfit1: l?.takeProfit1 ?? 0,
    takeProfit2: l?.takeProfit2 ?? 0,
    takeProfit3: l?.takeProfit3 ?? 0,
    riskReward: l ? `1:${l.rr[1]}` : '',
    reason: r.holdReason ? `${r.holdReason} ${r.verdict.reason}` : r.verdict.reason,
    strategy: r.verdict.strategy,
    bestTimeToEnter: [r.verdict.bestTimeToEnter, r.verdict.invalidation && `Invalidation: ${r.verdict.invalidation}`]
      .filter(Boolean)
      .join(' · '),
    largeMove: r.largeMove,
    confluenceBreakdown: r.verdict.confluenceBreakdown,
    warnings: r.warnings,
    marketData: {
      currentPrice: r.currentPrice,
      session: r.killzone.currentSession,
      killzoneQuality: r.killzone.quality,
      h4Bias: r.biases.htf,
      h1Bias: r.biases.mid,
      m15Bias: r.biases.entry,
    },
  };
}
