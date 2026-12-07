// ═══════════════════════════════════════════════════════════
// Signal engine — data → indicators/structure → AI verdict → gated,
// deterministic trade plan. Shared by manual generation and the scanner.
// ═══════════════════════════════════════════════════════════

import { getSingleTick, getOHLC, getOHLCWithVolume, closedBarsOnly } from '@/lib/market/biquote';
import { analyzeAllIndicators, type OHLCBar } from '@/lib/indicators/technical';
import { analyzeMarketStructure } from '@/lib/indicators/structure';
import { getKillzoneInfo, type KillzoneInfo } from '@/lib/indicators/killzone';
import { buildICTSMCPrompt, type FrameContext } from '@/lib/ai/prompts/ict-smc';
import { generateJson } from '@/lib/ai/model';
import { parseAiVerdict, scoreConfluence, type AiVerdict, type ConfluenceKey } from '@/lib/ai/signal-schema';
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

async function fetchBars(pair: string, interval: string, limit = 150): Promise<OHLCBar[]> {
  let bars: OHLCBar[] = [];
  try {
    bars = await getOHLCWithVolume(pair, interval, limit);
  } catch {
    /* fall through */
  }
  if (bars.length < MIN_BARS) {
    try {
      const bq = await getOHLC(pair, interval, limit);
      if (bq.length >= MIN_BARS) {
        bars = bq.map((b: OHLCBar) => ({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 }));
      }
    } catch {
      /* ignore */
    }
  }
  return closedBarsOnly(bars, interval);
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
  const killzoneApplies = !ignoresKillzones(assetClass);

  // ── Data ──
  const tick = await getSingleTick(pair);
  if (!tick || !(tick.price > 0)) throw new EngineError('Live price is unavailable for this instrument right now', 404);

  const uniqueTfs = [...new Set(stack)];
  const fetched = await Promise.all(uniqueTfs.map((tf) => fetchBars(pair, tf)));
  const barsByTf = Object.fromEntries(uniqueTfs.map((tf, i) => [tf, fetched[i]]));

  for (const tf of stack) {
    if ((barsByTf[tf]?.length ?? 0) < MIN_BARS) {
      throw new EngineError(`Not enough ${tf} history for ${pair} (${barsByTf[tf]?.length ?? 0} candles)`, 404);
    }
  }

  const roles: FrameContext['role'][] = ['HTF', 'MID', 'ENTRY'];
  const frames = stack.map((tf, i) => ({
    role: roles[i],
    timeframe: tf,
    ind: analyzeAllIndicators(barsByTf[tf]),
    structure: analyzeMarketStructure(barsByTf[tf]),
  })) as [FrameContext, FrameContext, FrameContext];
  const [htf, mid, entry] = frames;

  // Spot FX volume from Yahoo is tick/zero volume — not usable.
  const entryBars = barsByTf[stack[2]];
  const nonZeroVol = entryBars.filter((b) => (b.volume ?? 0) > 0).length / entryBars.length;
  const volumeReliable = assetClass !== 'FOREX' && nonZeroVol > 0.8;
  const unavailable: ConfluenceKey[] = [];
  if (!volumeReliable) unavailable.push('volume', 'vwap');
  if (!killzoneApplies) unavailable.push('killzone');

  // ── AI verdict (one repair attempt on bad JSON) ──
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
  });

  let text = await generateJson(prompt);
  let parsed = parseAiVerdict(text);
  if (!parsed.ok) {
    text = await generateJson(
      `${prompt}\n\nYour previous reply was rejected (${parsed.error}). Return ONLY the JSON object with every field from the schema.`
    );
    parsed = parseAiVerdict(text);
  }
  if (!parsed.ok) throw new EngineError(`AI returned an invalid response: ${parsed.error}`, 502);
  const verdict = parsed.data;

  // ── Gates ──
  const warnings = [...verdict.warnings];
  let quality = scoreConfluence(verdict.confluenceBreakdown, unavailable);
  let confidence = Math.round(verdict.confidence);
  let holdReason: string | undefined;
  let levels: TradeLevels | null = null;
  let signal: EngineResult['signal'] = verdict.signal;

  if (signal !== 'HOLD') {
    const dirBias = signal === 'BUY' ? 'BULLISH' : 'BEARISH';
    const opposite = signal === 'BUY' ? 'BEARISH' : 'BULLISH';

    if (htf.structure.bias === opposite) {
      const counterConfirmed = mid.structure.lastCHoCH?.direction === dirBias && entry.structure.lastCHoCH?.direction === dirBias;
      if (!counterConfirmed) {
        quality = Math.min(quality, 4);
        warnings.push(`Counter-trend: ${htf.timeframe} structure is ${opposite.toLowerCase()} without a confirmed reversal.`);
      } else {
        quality = Math.max(0, quality - 1);
        warnings.push(`Counter-trend reversal against ${htf.timeframe} bias — size down.`);
      }
    }

    if (killzoneApplies && killzone.quality === 'AVOID') {
      quality = Math.max(0, quality - 1);
      warnings.push('Outside the main London / New York sessions — lower liquidity.');
    }

    try {
      levels = computeTradeLevels({
        pair,
        direction: signal,
        entry: tick.price,
        atr: entry.ind.atr,
        entryStructure: entry.structure,
        midStructure: mid.structure,
      });
      const invalid = validateLevels(signal, levels);
      if (invalid) throw new Error(invalid);
      if (levels.obstacle) quality = Math.max(0, quality - 1);
      warnings.push(...levels.notes);
    } catch (e) {
      holdReason = `Could not build a valid trade plan: ${(e as Error).message}`;
      levels = null;
    }

    if (!holdReason && quality < minQuality) {
      holdReason = `Setup graded ${quality}/10 — below the ${minQuality}/10 minimum for a trade.`;
    }
    if (holdReason) signal = 'HOLD';
  } else {
    holdReason = 'The model found no high-probability setup right now.';
  }

  // Confidence can never outrun the checklist.
  confidence = Math.max(0, Math.min(confidence, 35 + quality * 6, 92));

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
