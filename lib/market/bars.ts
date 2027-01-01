import { getDeltaPair, getOHLC, getOHLCWithVolume, closedBarsOnly } from '@/lib/market/biquote';
import type { OHLCBar } from '@/lib/indicators/technical';
import { getAssetClass } from '@/lib/market/instruments';

const MIN_BARS = 50;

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
