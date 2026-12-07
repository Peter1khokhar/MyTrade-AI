import { getOHLC, getOHLCWithVolume, INTERVAL_SECONDS } from '@/lib/market/biquote';
import { getAssetClass } from '@/lib/market/instruments';
import type { EvalBar } from '@/lib/trades/evaluate';

export interface CandleWindow {
  bars: EvalBar[];
  interval: string;
  barSeconds: number;
  source: 'biquote' | 'yahoo';
}

interface RawBar { time: number; high: number; low: number; close: number }

function normalise(raw: RawBar[], barSeconds: number): EvalBar[] {
  const nowSec = Date.now() / 1000;
  return raw
    .filter((b) => Number.isFinite(b.time) && b.high != null && b.low != null && b.time + barSeconds <= nowSec)
    .map((b) => ({ time: b.time, high: b.high, low: b.low, close: b.close }))
    .sort((a, b) => a.time - b.time);
}

/**
 * Closed candles covering [fromSec, now], preferring the feed the entry price came from
 * (Biquote for FX / metals / energy, Yahoo for crypto and indices).
 *
 * Feeds cap how many bars they return, so we verify the first bar actually reaches back to
 * `fromSec` and step up to a coarser interval (or the other feed) when it doesn't — replaying
 * from a later start would silently skip part of the trade.
 */
export async function getCandlesSince(pair: string, fromSec: number): Promise<CandleWindow> {
  const cls = getAssetClass(pair);
  const sources: CandleWindow['source'][] = cls === 'CRYPTO' || cls === 'INDEX' ? ['yahoo'] : ['biquote', 'yahoo'];
  const spanSec = Math.max(0, Date.now() / 1000 - fromSec);

  let fallback: CandleWindow | null = null;

  // Same feed as the entry price first (a coarser candle beats a different price series,
  // e.g. Yahoo's gold futures vs. the spot price the trade was opened at).
  for (const source of sources) {
    for (const interval of ['5m', '15m', '1h']) {
      const barSeconds = INTERVAL_SECONDS[interval];
      const limit = Math.min(Math.ceil(spanSec / barSeconds) + 24, 5000);
      let raw: RawBar[] = [];
      try {
        raw = source === 'biquote' ? await getOHLC(pair, interval, limit) : await getOHLCWithVolume(pair, interval, limit);
      } catch {
        continue;
      }
      const bars = normalise(raw, barSeconds);
      if (bars.length === 0) continue;
      const window = { bars, interval, barSeconds, source };
      if (bars[0].time <= fromSec) return window;
      // Keep the best partial window in case nothing covers the full span.
      if (!fallback || bars[0].time < fallback.bars[0].time) fallback = window;
    }
  }

  if (fallback) {
    console.warn(`[candles] ${pair}: no feed covers the full window; earliest bar ${new Date(fallback.bars[0].time * 1000).toISOString()}`);
    return fallback;
  }
  return { bars: [], interval: '5m', barSeconds: 300, source: sources[0] };
}
