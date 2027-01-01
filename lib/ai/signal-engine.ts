// ═══════════════════════════════════════════════════════════
// Signal engine — data → indicators/structure → AI verdict → gated,
// deterministic trade plan. Shared by manual generation and the scanner.
// ═══════════════════════════════════════════════════════════

import { getSingleTick, getDeltaPair, isMarketOpen } from '@/lib/market/biquote';
import { fetchBars } from '@/lib/market/bars';
import { analyzeAllIndicators } from '@/lib/indicators/technical';
import { analyzeMarketStructure } from '@/lib/indicators/structure';
import { getKillzoneInfo, type KillzoneInfo } from '@/lib/indicators/killzone';
import { buildICTSMCPrompt, type FrameContext } from '@/lib/ai/prompts/ict-smc';
import { createHash } from 'node:crypto';
import { generateJson, AiProviderError } from '@/lib/ai/model';
import { checkRules, getTrendFilter, type RuleFrame } from '@/lib/ai/rule-check';
import { learnFrom, measureLean, MIN_LEAN, pastResult, sizePosition, type Lesson, type MarketLean, type PastTrades, type PositionSize } from '@/lib/ai/lean';
import { pickStrategy, readMarket, STATE_LABEL, STRATEGY_LABEL, type StrategyPast, type StrategySetup } from '@/lib/ai/playbook';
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
  /** CONFIRMED passed every rule. SUGGESTION is only the direction the evidence leans to. */
  setup: 'CONFIRMED' | 'SUGGESTION' | 'NONE';
  lean: MarketLean;
  /** False when there is too little past data to back the chance shown */
  chanceMeasured: boolean;
  size: PositionSize | null;
  lesson: Lesson | null;
  /** What kind of market this is, which strategy fits it and how that strategy did in the past */
  market: MarketSummary | null;
}

export interface MarketSummary {
  state: string;
  adx: number;
  /** Null when there is no trade */
  strategy: string | null;
  seen: string;
  past: { avgR: number; won?: number; trades?: number } | null;
  /** Strategies with a setup on the chart that were left out because they kept losing in past testing */
  skipped: string[];
}

export class EngineError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

/** No signal on a closed market: its last price is old, and the next one can be far away from it. */
export class MarketClosedError extends EngineError {
  constructor(pair: string) {
    super(`${pair} is closed right now, so its last price is old. Ask again when it opens.`, 409);
  }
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
  /** Also suggest a direction when no rule-confirmed setup exists. The scanner leaves this off. */
  suggest?: boolean;
  /** False skips the AI review, for the forward test, which measures the rules alone */
  review?: boolean;
  pastTrades?: PastTrades;
  /** The four-timeframe desk's setup for the 15m chart; it replaces the playbook's pick there */
  desk?: { setup: StrategySetup; past: StrategyPast | null } | null;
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
  if (!isMarketOpen(tick)) throw new MarketClosedError(pair);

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
  const lean = measureLean(tick.price, frames, trend?.side ?? null);
  let side = trend?.side ?? 'BUY';
  const killzoneScore = !killzoneApplies || killzone.isKillzoneActive ? 1 : killzone.quality === 'AVOID' ? 0 : 0.5;
  let rules = checkRules(side, tick.price, frames, killzoneScore);
  let ruleQuality = scoreConfluence(rules, unavailable);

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

  const read = readMarket(barsByTf[stack[2]], barsByTf[stack[1]]);
  const own = pickStrategy(read, timeframe, assetClass);
  const pick = params.desk === undefined ? own.pick : params.desk;
  const skipped = params.desk === undefined ? own.skipped : [];
  /** The playbook strategy this signal is built on, if it is not the plain breakout */
  let play: typeof pick = null;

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

  // ── No confirmed breakout: use the strategy that fits this market, or else the side the evidence
  //    leans to, unless it is evenly split ──
  let setup: EngineResult['setup'] = holdReason ? 'NONE' : 'CONFIRMED';
  const noSetupReason = holdReason;
  if (holdReason && params.suggest) {
    play = pick;
    side = play?.setup.side ?? lean.side;
    rules = checkRules(side, tick.price, frames, killzoneScore);
    ruleQuality = scoreConfluence(rules, unavailable);
    levels = null;
    const extraScore = learnFrom(params.pastTrades?.[side] ?? [], side)?.extraScore ?? 0;
    const needed = MIN_LEAN + extraScore;
    const sideScore = side === 'BUY' ? lean.up : lean.down;
    if (play && extraScore > 0 && sideScore < needed) {
      holdReason = `There is a ${STRATEGY_LABEL[play.setup.id].toLowerCase()} setup to ${side === 'BUY' ? 'buy' : 'sell'}, but the last trades like this lost, so it needs a score of ${needed}/100 before trying again. It is at ${sideScore}/100.`;
    } else if (!play && lean.score < MIN_LEAN) {
      holdReason = `The evidence is split: ${lean.up}% points up and ${lean.down}% points down. No side is worth a trade right now.`;
    } else if (!play && lean.score < needed) {
      holdReason = `The evidence leans ${side === 'BUY' ? 'up' : 'down'} (${lean.score}/100), but the last trades like this lost, so it needs ${needed}/100 before trying again.`;
    } else {
      try {
        levels = computeTradeLevels({ pair, direction: side, entry: tick.price, atr: entry.ind.atr, entryStructure: entry.structure, midStructure: mid.structure });
        const invalid = validateLevels(side, levels);
        if (invalid) throw new Error(invalid);
        holdReason = undefined;
        setup = play?.past?.proven ? 'CONFIRMED' : 'SUGGESTION';
      } catch (e) {
        holdReason = `Could not build a valid trade plan: ${(e as Error).message}`;
        levels = null;
      }
    }
  }
  const lesson = learnFrom(params.pastTrades?.[side] ?? [], side);

  const ruleVerdict: AiVerdict = {
    signal: holdReason ? 'HOLD' : side,
    confidence: 100, // capped by the grade below
    strategy: play ? STRATEGY_LABEL[play.setup.id] : setup === 'CONFIRMED' ? 'Trend breakout' : 'Market lean',
    reason: `${play && !holdReason ? `${STRATEGY_LABEL[play.setup.id]}: ${play.setup.seen}. ` : ''}${htf.timeframe} structure is ${htf.structure.bias.toLowerCase()}, ${mid.timeframe} is ${mid.structure.bias.toLowerCase()} and ${entry.timeframe} is ${entry.structure.bias.toLowerCase()}. ${
      trend ? `Price is ${side === 'BUY' ? 'above' : 'below'} the 200-candle average at ${roundPrice(pair, trend.ema200)}.` : ''
    } RSI on ${entry.timeframe} is ${entry.ind.rsi.toFixed(0)}.`,
    bestTimeToEnter: holdReason
      ? ''
      : play && setup === 'CONFIRMED'
        ? `Near the current price, while the last ${timeframe} candle's level holds.`
      : setup === 'CONFIRMED'
        ? `Near the current price, while the ${timeframe} breakout holds.`
        : trend && trend.side === side && !trend.breakout
          ? `Now with a small size, or wait for a ${timeframe} close ${side === 'BUY' ? 'above' : 'below'} ${roundPrice(pair, trend.trigger)} for a stronger signal.`
          : 'Now with a small size only.',
    invalidation: '',
    warnings: [],
    confluenceBreakdown: rules,
  };

  // ── AI review ──
  let verdict = ruleVerdict;
  let aiDisagrees = false;
  if (!holdReason && params.review !== false) {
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
      market: read ? `${STATE_LABEL[read.state]} (ADX ${read.adx})` : undefined,
      candidate: { side, breakout: setup === 'CONFIRMED' && !play, play: play ? { name: STRATEGY_LABEL[play.setup.id], seen: play.setup.seen } : undefined, brokenLevel: trend?.level, ema200: trend?.ema200, scores: rules, up: lean.up, noSetupReason },
    });
    // The verdict only changes when a new candle closes, so everyone asking in between shares one reply.
    const lessonKey = learningContext ? createHash('sha1').update(learningContext).digest('hex').slice(0, 10) : 'none';
    const lastBar = entryBars[entryBars.length - 1].time;
    const cache = { key: `signal:${getDeltaPair(pair)}:${timeframe}:${lastBar}:${side}:${setup}:${play?.setup.id ?? 'none'}:${lessonKey}`, ttlSec: MAX_HOLD_HOURS[timeframe] * 3600 };
    try {
      const reply = parseAiVerdict(await generateJson(prompt, { cache, isValid: (t) => parseAiVerdict(t).ok }));
      if (!reply.ok) throw new AiProviderError(`invalid reply: ${reply.error}`, 502);
      verdict = reply.data;
      // Keep our own name for the strategy, so results can be compared per strategy later.
      verdict.strategy = ruleVerdict.strategy;
      // The AI can mark a factor down, but not credit something the chart does not show.
      verdict.confluenceBreakdown = Object.fromEntries(
        CONFLUENCE_KEYS.map((k) => [k, Number(Math.min(rules[k], (rules[k] + reply.data.confluenceBreakdown[k]) / 2).toFixed(2))])
      ) as AiVerdict['confluenceBreakdown'];
      if (verdict.signal !== side) {
        if (params.suggest) {
          // Keep the idea visible, but at the smallest size and with the disagreement spelled out.
          aiDisagrees = true;
          setup = 'SUGGESTION';
          verdict.signal = side;
        } else {
          verdict.signal = 'HOLD';
          holdReason = 'The rules found a breakout, but the AI review advised against it.';
        }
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
  let signal: EngineResult['signal'] = verdict.signal;

  // A setup that lost its grade is only a suggestion from here on.
  if (params.suggest && setup === 'CONFIRMED' && quality - (levels?.obstacle ? 1 : 0) < minQuality) setup = 'SUGGESTION';
  const general = pastResult(timeframe, assetClass, side, setup === 'CONFIRMED');
  const past = !play
    ? { ...general, proven: general.avgR > 0.1 }
    : play.past
      ? { ...play.past, measured: true }
      : { chance: 50, avgR: 0, measured: false, proven: false };

  if (signal !== 'HOLD') {
    if (aiDisagrees) warnings.unshift('The AI review would rather wait. Use the smallest size or skip this one.');
    if (play && (side === 'BUY' ? lean.up : lean.down) < 50) warnings.unshift('Most signs on the chart point the other way, so this trade goes against the market.');
    if (setup === 'SUGGESTION') {
      if (play && past.avgR > 0 && !past.proven)
        warnings.push(`${STRATEGY_LABEL[play.setup.id]} made a little money here in past testing, but not enough to rely on.`);
      if (past.avgR <= 0)
        warnings.push(
          past.measured
            ? `Suggestions like this one did not make money in past testing on the ${timeframe} chart. Treat it as practice.`
            : `There is too little past data on the ${timeframe} chart to know whether suggestions like this work. Treat it as practice.`
        );
    }
    // Measured by replaying these rules over past prices; see CLAUDE.md.
    else if (assetClass === 'FOREX') warnings.push('These rules did not make money on forex pairs in past testing. Treat this as practice.');
    else if (timeframe !== '1d') warnings.push(`These rules showed no reliable profit on the ${timeframe} chart in past testing. The daily chart did better.`);
    else if (past.avgR <= 0) warnings.push('Daily sell breakouts only broke even in past testing. The profit came from the buys, so the size is smaller here.');

    if (killzoneApplies && killzone.quality === 'AVOID') warnings.push('Outside the main London / New York sessions — lower liquidity.');

    if (levels?.obstacle) quality = Math.max(0, quality - 1);
    if (levels) warnings.push(...levels.notes);

    if (setup === 'CONFIRMED' && !holdReason && quality < minQuality) {
      holdReason = `Setup graded ${quality}/10 — below the ${minQuality}/10 minimum for a trade.`;
    }
    if (holdReason) signal = 'HOLD';
  }

  if (signal === 'HOLD') setup = 'NONE';

  // ── Size: full only where past testing made money, smaller everywhere else ──
  let size: PositionSize | null = null;
  if (signal !== 'HOLD' && levels) {
    const { proven } = past;
    let riskPct = setup === 'CONFIRMED' ? (proven ? 1 : 0.5) : proven && !aiDisagrees ? 0.5 : 0.25;
    if (lesson?.halveRisk) riskPct /= 2;
    size = sizePosition(pair, levels.entry, levels.stopLoss, riskPct);
  }

  const pip = getPipSize(pair);
  const extended = levels ? Math.abs(levels.takeProfit3 - levels.entry) : 0;

  return {
    pair,
    timeframe,
    signal,
    modelSignal: verdict.signal,
    // How often price really went this way in the past, never the model's own guess.
    confidence: signal === 'HOLD' ? 50 : past.chance,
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
    setup,
    lean,
    chanceMeasured: past.measured,
    size,
    lesson,
    market: read && {
      state: STATE_LABEL[read.state],
      adx: read.adx,
      strategy: signal === 'HOLD' ? null : ruleVerdict.strategy,
      seen: signal !== 'HOLD' && play ? play.setup.seen : '',
      past: signal === 'HOLD' || !past.measured ? null : { avgR: past.avgR, won: play?.past?.won, trades: play?.past?.trades },
      skipped: skipped.map((s) => `${STRATEGY_LABEL[s.id]} (${s.side === 'BUY' ? 'buy' : 'sell'})`),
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
    setup: r.setup,
    lean: { up: r.lean.up, down: r.lean.down },
    chanceMeasured: r.chanceMeasured,
    size: r.size,
    lesson: r.lesson?.text ?? '',
    market: r.market,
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
