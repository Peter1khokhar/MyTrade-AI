import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { analyzeMarketStructure } from '@/lib/indicators/structure';
import type { OHLCBar } from '@/lib/indicators/technical';
import { fetchBars } from '@/lib/market/bars';
import { getSingleTick, INTERVAL_SECONDS, SUPPORTED_PAIRS } from '@/lib/market/biquote';
import { getPricePrecision } from '@/lib/market/instruments';

const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h', '1d'];

function emaLine(bars: OHLCBar[], period: number) {
  if (bars.length < period) return [];
  const k = 2 / (period + 1);
  let ema = bars.slice(0, period).reduce((a, b) => a + b.close, 0) / period;
  const out = [{ time: bars[period - 1].time!, value: ema }];
  for (const b of bars.slice(period)) out.push({ time: b.time!, value: (ema = b.close * k + ema * (1 - k)) });
  return out;
}

const saved = new Map<string, { data: unknown; until: number }>();

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Please sign in' }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const pair = q.get('pair')?.toUpperCase() ?? '';
  const tf = q.get('tf') ?? '15m';
  if (!SUPPORTED_PAIRS.includes(pair) || !TIMEFRAMES.includes(tf)) return NextResponse.json({ success: false, message: 'Unknown market or timeframe' }, { status: 400 });

  const key = `${pair}:${tf}`;
  const hit = saved.get(key);
  if (hit && hit.until > Date.now()) return NextResponse.json(hit.data);

  try {
    const tick = await getSingleTick(pair);
    if (!tick) throw new Error('no live price');
    const bars = await fetchBars(pair, tf, tick.price);
    if (bars.length < 20) return NextResponse.json({ success: false, message: `There are not enough ${tf} candles for this market right now.` }, { status: 503 });

    const recent = bars.slice(-150);
    const st = analyzeMarketStructure(recent);
    const last = recent[recent.length - 1].close;
    const untouched = st.liquidity.filter((z) => !z.swept).map((z) => z.price);
    const near = (list: number[]) => list.sort((a, b) => Math.abs(a - last) - Math.abs(b - last)).slice(0, 2);
    // Spot feeds have no traded volume, only how often the price changed (tick volume).
    const volumes = bars.map((b) => ({ time: b.time!, value: b.volume || (b as { tickVolume?: number }).tickVolume || 0 }));
    const hasVolume = volumes.slice(-100).filter((v) => v.value > 0).length > 50;
    const data = {
      success: true,
      pair,
      tf,
      precision: getPricePrecision(pair),
      bars: bars.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })),
      volume: hasVolume ? volumes : null,
      ema20: emaLine(bars, 20),
      ema50: emaLine(bars, 50),
      ema200: emaLine(bars, 200),
      resistance: near(untouched.filter((p) => p > last)),
      support: near(untouched.filter((p) => p < last)),
      events: st.events.slice(-6).map((e) => ({ type: e.type, direction: e.direction, time: recent[e.breakIndex].time })),
      zones: [
        ...st.fvgs.filter((g) => !g.filled).slice(-2).map((g) => ({ kind: 'FVG', time: recent[g.index].time, type: g.type, high: g.high, low: g.low })),
        ...st.orderBlocks.filter((o) => !o.mitigated).slice(-2).map((o) => ({ kind: 'OB', time: recent[o.index].time, type: o.type, high: o.high, low: o.low })),
      ],
    };
    const ms = INTERVAL_SECONDS[tf] * 1000;
    saved.set(key, { data, until: Math.min((Math.floor(Date.now() / ms) + 1) * ms + 6_000, Date.now() + 5 * 60_000) });
    return NextResponse.json(data);
  } catch (e) {
    console.error(`[candles] ${key}:`, e instanceof Error ? e.message : e);
    return NextResponse.json({ success: false, message: 'The chart data is unavailable right now. It will be tried again.' }, { status: 503 });
  }
}
