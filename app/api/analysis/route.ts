import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth/auth';
import { DAY, hit } from '@/lib/auth/rate-limit';
import { getSingleTick, getDeltaPair, isMarketOpen, SUPPORTED_PAIRS } from '@/lib/market/biquote';
import { fetchBars } from '@/lib/market/bars';
import { getTrendFilter } from '@/lib/ai/rule-check';
import { measureLean, MIN_LEAN } from '@/lib/ai/lean';
import { generateJson } from '@/lib/ai/model';
import { analyzeAllIndicators, calculateATR } from '@/lib/indicators/technical';
import { analyzeMarketStructure } from '@/lib/indicators/structure';
import { ignoresKillzones, getAssetClass, roundPrice } from '@/lib/market/instruments';

export const maxDuration = 60;

const analysisSchema = z.object({
  pair: z.string().transform((s) => s.toUpperCase()).refine((s) => SUPPORTED_PAIRS.includes(s)),
});

/** The written part of the report. Levels, bias and volatility are measured, never asked for. */
const narrativeSchema = z.object({
  summary: z.string().min(10).max(1200),
  ictConcepts: z.object({ orderBlocks: z.string(), fairValueGaps: z.string(), liquidity: z.string(), marketStructure: z.string() }),
  timeframeAlignment: z.string(),
  riskFactors: z.array(z.string()).min(1).max(6),
  tradeIdeas: z.object({ scalping: z.string(), intraday: z.string(), swing: z.string() }),
  recommendation: z.string(),
});
type Narrative = z.infer<typeof narrativeSchema>;

function parseNarrative(text: string): Narrative | null {
  try {
    const parsed = narrativeSchema.safeParse(JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? ''));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: 'Please log in' }, { status: 401 });
    }

    const validation = analysisSchema.safeParse(await req.json().catch(() => null));
    if (!validation.success) {
      return NextResponse.json({ success: false, message: 'Enter a valid pair' }, { status: 400 });
    }
    const { pair } = validation.data;

    const tick = await getSingleTick(pair);
    if (!tick || !(tick.price > 0)) {
      return NextResponse.json({ success: false, message: 'Market data is not available' }, { status: 404 });
    }
    if (!isMarketOpen(tick)) return NextResponse.json({ success: false, closed: true, message: `${pair} is closed right now, so its last price is old. Ask again when it opens.` }, { status: 409 });
    if (!(await hit(`analysis:${session.user.id}`, 30, DAY))) return NextResponse.json({ success: false, message: 'You have used your 30 analyses for today. They keep the free AI available for everyone.' }, { status: 429 });
    const tfs = ['15m', '1h', '4h'] as const;
    const series = await Promise.all(tfs.map((tf) => fetchBars(pair, tf, tick.price)));
    if (series.some((b) => b.length < 50)) {
      return NextResponse.json({ success: false, message: 'Market data is not available' }, { status: 404 });
    }

    const p = (n: number) => roundPrice(pair, n);
    const frames = series.map((all, i) => {
      const bars = all.slice(-150);
      return { tf: tfs[i], bars, ind: analyzeAllIndicators(bars), structure: analyzeMarketStructure(bars) };
    });
    const [f15, f1h, f4h] = frames;

    // ── Bias: structure and EMA trend on each timeframe, higher ones weighing more ──
    const points = frames.reduce((sum, f, i) => {
      const v = (d: string) => (d === 'BULLISH' ? 1 : d === 'BEARISH' ? -1 : 0);
      return sum + (i + 1) * (v(f.structure.bias) + v(f.ind.trend.direction));
    }, 0); // -12 … 12
    const marketBias = points >= 4 ? 'BULLISH' : points <= -4 ? 'BEARISH' : 'NEUTRAL';
    const biasStrength = Math.abs(points) >= 10 ? 'STRONG' : Math.abs(points) >= 6 ? 'MODERATE' : 'WEAK';

    // Always say which way the evidence points, even when no setup is confirmed.
    const lean = measureLean(tick.price, [f4h, f1h, f15], getTrendFilter(series[1], tick.price)?.side ?? null);
    const leanLine =
      lean.score < MIN_LEAN
        ? `Evidence is split: ${lean.up}/100 up, ${lean.down}/100 down.`
        : `Evidence leans ${lean.side === 'BUY' ? 'up' : 'down'}: ${lean.score}/100. This counts signs on the chart, it is not a win chance.`;

    // ── Key levels: real swing points, nearest first ──
    const swings = [...f4h.structure.swings, ...f1h.structure.swings];
    const pick = (above: boolean) => {
      const out: number[] = [];
      for (const s of swings
        .filter((x) => (above ? x.type === 'HIGH' && x.price > tick.price : x.type === 'LOW' && x.price < tick.price))
        .sort((a, b) => Math.abs(a.price - tick.price) - Math.abs(b.price - tick.price))) {
        if (out.every((o) => Math.abs(o - s.price) > 0.5 * f1h.ind.atr)) out.push(p(s.price));
        if (out.length === 3) break;
      }
      return out;
    };
    const keyLevels = { support: pick(false), resistance: pick(true) };

    const usualRange = calculateATR(series[1].slice(-150), 100);
    const ratio = usualRange > 0 ? f1h.ind.atr / usualRange : 1;
    const volatility = ratio > 1.3 ? 'HIGH' : ratio < 0.75 ? 'LOW' : 'MEDIUM';
    const bestSession = ignoresKillzones(getAssetClass(pair)) ? 'Any (24/7 market)' : /JPY|AUD|NZD/.test(pair) ? 'Tokyo / London' : 'London / New York';

    // ── Plain description of what was measured; used when the AI is unavailable ──
    const zone = (z: { type: string; low: number; high: number }) => `${z.type.toLowerCase()} ${p(z.low)}–${p(z.high)}`;
    const obs = [...f4h.structure.orderBlocks, ...f1h.structure.orderBlocks].filter((o) => !o.mitigated).slice(-3).map(zone);
    const gaps = [...f4h.structure.fvgs, ...f1h.structure.fvgs].filter((g) => !g.filled).slice(-3).map(zone);
    const pools = f1h.structure.liquidity.filter((l) => !l.swept).map((l) => `${l.type === 'BSL' ? 'above' : 'below'} ${p(l.price)}`);
    const event = f4h.structure.events[f4h.structure.events.length - 1];
    const breakout = (i: number, tf: string) => {
      const t = getTrendFilter(series[i], tick.price);
      if (!t) return `Not enough ${tf} history to judge.`;
      const [verb, dir] = t.side === 'BUY' ? ['buying', 'above'] : ['selling', 'below'];
      return t.breakout ? `The ${tf} trend favours ${verb} and a fresh breakout is in place.` : `The ${tf} trend favours ${verb}. Wait for a ${tf} close ${dir} ${p(t.trigger)}.`;
    };
    const measured: Narrative = {
      summary: `${pair} looks ${marketBias.toLowerCase()} (${biasStrength.toLowerCase()}). Structure is ${f4h.structure.bias.toLowerCase()} on 4h, ${f1h.structure.bias.toLowerCase()} on 1h and ${f15.structure.bias.toLowerCase()} on 15m. Volatility is ${volatility.toLowerCase()} compared with recent days.`,
      ictConcepts: {
        orderBlocks: obs.length ? `Unmitigated: ${obs.join(', ')}` : 'No unmitigated order block nearby.',
        fairValueGaps: gaps.length ? `Unfilled: ${gaps.join(', ')}` : 'No unfilled gap nearby.',
        liquidity: pools.length ? `Resting ${pools.join(', ')}` : 'Recent highs and lows have been swept.',
        marketStructure: event ? `Last 4h event: ${event.direction.toLowerCase()} ${event.type} at ${p(event.brokenLevel)}` : 'No clear break of structure on 4h.',
      },
      timeframeAlignment:
        new Set(frames.map((f) => f.structure.bias)).size === 1
          ? `15m, 1h and 4h all agree: ${f4h.structure.bias.toLowerCase()}.`
          : `Mixed: 15m ${f15.structure.bias.toLowerCase()}, 1h ${f1h.structure.bias.toLowerCase()}, 4h ${f4h.structure.bias.toLowerCase()}.`,
      riskFactors: [
        ...(volatility === 'HIGH' ? ['Volatility is high, so stops need more room and size should be smaller.'] : []),
        ...(marketBias === 'NEUTRAL' ? ['Timeframes disagree, so false breakouts are more likely.'] : []),
        ...(f1h.ind.rsi > 70 || f1h.ind.rsi < 30 ? [`1h RSI is ${f1h.ind.rsi.toFixed(0)}, so the move may be stretched.`] : []),
        'Economic news can overrule any chart level.',
      ],
      tradeIdeas: { scalping: breakout(0, '15m'), intraday: breakout(1, '1h'), swing: breakout(2, '4h') },
      recommendation: marketBias === 'NEUTRAL' ? 'No clear edge. Waiting is reasonable.' : `Bias is ${marketBias.toLowerCase()}. Wait for a confirmed close before acting.`,
    };

    const prompt = `You are a careful ICT / SMC market analyst writing for retail traders who are still learning. Explain the measured facts below in plain English. Use only these prices, never invent others, and never promise profit.

${pair} at ${p(tick.price)} (${tick.changePercent.toFixed(2)}% today). Bias ${marketBias}, ${biasStrength}. Volatility ${volatility}. RSI 15m ${f15.ind.rsi.toFixed(0)}, 1h ${f1h.ind.rsi.toFixed(0)}, 4h ${f4h.ind.rsi.toFixed(0)}.
Support ${keyLevels.support.join(', ') || 'none'}. Resistance ${keyLevels.resistance.join(', ') || 'none'}.
Facts: ${JSON.stringify(measured)}

Return ONLY JSON with exactly the same fields as Facts, each value one or two sentences. Keep the conditions in tradeIdeas unchanged in meaning.`;

    let narrative = measured;
    try {
      const lastBar = series[0][series[0].length - 1].time;
      const text = await generateJson(prompt, {
        cache: { key: `analysis:${getDeltaPair(pair)}:${Math.floor((lastBar ?? 0) / 3600)}`, ttlSec: 3600 },
        isValid: (t) => parseNarrative(t) !== null,
      });
      narrative = parseNarrative(text) ?? measured;
    } catch (e) {
      console.error('[analysis] AI unavailable, using the measured report:', e instanceof Error ? e.message : e);
    }

    return NextResponse.json({
      success: true,
      pair,
      currentPrice: p(tick.price),
      analysis: { marketBias, biasStrength, keyLevels, bestSession, volatility, ...narrative, recommendation: `${leanLine} ${narrative.recommendation}` },
      marketData: { rsi15m: f15.ind.rsi.toFixed(2), rsi1h: f1h.ind.rsi.toFixed(2), rsi4h: f4h.ind.rsi.toFixed(2) },
    });
  } catch (error) {
    console.error('❌ Analysis error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Analysis failed. Please try again.',
      },
      { status: 500 }
    );
  }
}