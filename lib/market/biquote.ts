import Biquote from 'biquote';

const bq: any = new Biquote();

export const DELTA_MAPPING: Record<string, string> = {
  // Forex
  'EURUSD': 'EURUSD', 'GBPUSD': 'GBPUSD', 'USDJPY': 'USDJPY', 
  'USDCHF': 'USDCHF', 'AUDUSD': 'AUDUSD', 'NZDUSD': 'NZDUSD', 'USDCAD': 'USDCAD',
  // Metals
  'XAUUSD': 'XAUUSD', 'XAUTUSD': 'XAUUSD', 'PAXGUSD': 'XAUUSD', 'XAGUSD': 'XAGUSD',
  // Energy
  'USOIL': 'USOIL', 'UKOIL': 'UKOIL', 'XCUUSD': 'XCUUSD',
  // Crypto & Indices (Yahoo fallback use karega)
  'BTCUSD': 'BTCUSD', 'ETHUSD': 'ETHUSD',
  'NAS100': 'NAS100', 'US30': 'US30',
};

export const PAIR_DISPLAY_NAMES: Record<string, string> = {
  'XAUUSD': 'Gold (XAUT)', 'XAUTUSD': 'Tether Gold', 'PAXGUSD': 'Pax Gold',
  'XAGUSD': 'Silver', 'BTCUSD': 'Bitcoin', 'ETHUSD': 'Ethereum',
  'NAS100': 'Nasdaq 100', 'US30': 'Dow Jones 30',
};

export const SUPPORTED_PAIRS = [
  'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'NZDUSD', 'USDCAD',
  'XAUTUSD', 'PAXGUSD', 'XAGUSD', 'USOIL', 'UKOIL', 'XCUUSD',
  'BTCUSD', 'ETHUSD', 'NAS100', 'US30',
];

export function getDeltaPair(pair: string): string {
  return DELTA_MAPPING[pair] || pair;
}

export function getDisplayName(pair: string): string {
  return PAIR_DISPLAY_NAMES[pair] || pair;
}

// 👇 Yahoo Finance Symbol Converter (BTC/NASDAQ ke liye zaroori)
export function getYahooSymbol(pair: string): string {
  const map: Record<string, string> = {
    'BTCUSD': 'BTC-USD', 'ETHUSD': 'ETH-USD',
    'NAS100': '^NDX', 'US30': '^DJI',
    'XAUTUSD': 'GC=F', 'PAXGUSD': 'GC=F', 'XAUUSD': 'GC=F',
    'XAGUSD': 'SI=F',
  };
  if (map[pair]) return map[pair];
  
  if (pair.length === 6 && pair.includes('USD')) {
    return `${pair.slice(0, 3)}${pair.slice(3)}=X`;
  }
  return pair;
}

export interface MarketTick {
  symbol: string; displaySymbol: string; price: number; change: number;
  changePercent: number; high?: number; low?: number; deltaPair: string;
  /** Live spread in price units, when the feed gives one */
  spread?: number;
  /** Seconds since the last quote */
  ageSec?: number;
  marketOpen?: boolean;
}

/** Half an hour without a quote counts as closed too: indices only report the time of their last price. */
export function isMarketOpen(tick: Pick<MarketTick, 'marketOpen' | 'ageSec'>): boolean {
  return tick.marketOpen !== false && (tick.ageSec ?? 0) < 1800;
}

/** The price feed sometimes drops a connection; one more try usually works. */
async function retryOnce(call: () => Promise<any>): Promise<any> {
  try {
    return await call();
  } catch {
    return call();
  }
}

export async function getSingleTick(symbol: string): Promise<MarketTick | null> {
  try {
    // Crypto aur Indices ke liye Yahoo use karo
    if (['BTCUSD', 'ETHUSD', 'NAS100', 'US30'].includes(symbol)) {
      const yahooSym = getYahooSymbol(symbol);
      const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${yahooSym}?interval=1m&range=1d`, {
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });
      const data = await res.json();
      const meta = data.chart.result[0].meta;
      return {
        symbol, displaySymbol: getDisplayName(symbol), deltaPair: symbol,
        price: meta.regularMarketPrice || 0,
        change: meta.regularMarketPrice - meta.previousClose,
        changePercent: ((meta.regularMarketPrice - meta.previousClose) / meta.previousClose) * 100,
        high: meta.regularMarketDayHigh, low: meta.regularMarketDayLow,
        ageSec: meta.regularMarketTime ? Math.max(0, Math.round(Date.now() / 1000 - meta.regularMarketTime)) : undefined,
      };
    }

    // Forex & Commodities ke liye Biquote
    const deltaPair = getDeltaPair(symbol);
    const data: any = await retryOnce(() => bq.tick(deltaPair));
    if (!data) return null;
    return {
      symbol, displaySymbol: getDisplayName(symbol), deltaPair,
      price: data.mid || 0, change: data.dayDiff || 0,
      changePercent: data.dayDiffPercent || 0, high: data.dayHigh ?? data.high, low: data.dayLow ?? data.low,
      spread: data.spread > 0 ? data.spread : undefined,
      ageSec: data.quoteAgeSeconds,
      marketOpen: data.marketState ? data.marketState === 'open' : undefined,
    };
  } catch (error) {
    console.error(`❌ Error fetching ${symbol}:`, error);
    return null;
  }
}

export async function getMultipleTicks(symbols: string[]): Promise<MarketTick[]> {
  const results = await Promise.all(symbols.map(s => getSingleTick(s)));
  return results.filter((t): t is MarketTick => t !== null && t.price > 0);
}

export async function getOHLC(symbol: string, interval = '15m', limit = 100): Promise<any[]> {
  try {
    const deltaPair = getDeltaPair(symbol);
    const bars: any[] = (await retryOnce(() => (bq as any).ohlc(deltaPair, { interval: interval as any, limit }))) || [];
    // Biquote returns `openTime` (ISO) — normalise to unix seconds in `time`, drop the forming bar.
    return bars
      .filter((b) => !b.isOpen)
      .map((b) => ({
        time: b.time ?? Math.floor(new Date(b.openTime).getTime() / 1000),
        open: b.open, high: b.high, low: b.low, close: b.close,
        volume: b.volume || b.tickVolume || 0,
      }))
      .filter((b) => Number.isFinite(b.time) && b.close != null);
  } catch (error) {
    console.error(`❌ Error fetching OHLC for ${symbol}:`, error);
    return [];
  }
}

// Yahoo has no 4h interval — 4h bars are built from 1h bars.
// Ranges are chosen to return comfortably more than 100 bars for each interval.
const YAHOO_RANGE: Record<string, { interval: string; range: string }> = {
  '1m': { interval: '1m', range: '5d' },
  '5m': { interval: '5m', range: '1mo' },
  '15m': { interval: '15m', range: '1mo' },
  '30m': { interval: '30m', range: '1mo' },
  '1h': { interval: '60m', range: '3mo' },
  '4h': { interval: '60m', range: '1y' },
  '1d': { interval: '1d', range: '2y' },
  '1wk': { interval: '1wk', range: '5y' },
  '1mo': { interval: '1mo', range: '10y' },
};

export const INTERVAL_SECONDS: Record<string, number> = {
  '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1wk': 604800, '1mo': 2592000,
};

function aggregateBars(bars: any[], bucketSeconds: number): any[] {
  const out: any[] = [];
  for (const b of bars) {
    const bucket = Math.floor(b.time / bucketSeconds) * bucketSeconds;
    const last = out[out.length - 1];
    if (last && last.time === bucket) {
      last.high = Math.max(last.high, b.high);
      last.low = Math.min(last.low, b.low);
      last.close = b.close;
      last.volume += b.volume || 0;
    } else {
      out.push({ time: bucket, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 });
    }
  }
  return out;
}

/** Drop the still-forming last candle so indicators only see closed bars. */
export function closedBarsOnly<T extends { time?: number }>(bars: T[], interval: string, nowSec = Date.now() / 1000): T[] {
  const len = INTERVAL_SECONDS[interval];
  if (!len || bars.length === 0) return bars;
  const last = bars[bars.length - 1];
  if (last.time !== undefined && last.time + len > nowSec) return bars.slice(0, -1);
  return bars;
}

export async function getOHLCWithVolume(symbol: string, interval = '15m', limit = 100): Promise<any[]> {
  try {
    const yahooSymbol = getYahooSymbol(symbol);
    const cfg = YAHOO_RANGE[interval] ?? { interval, range: '1mo' };

    const url = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=${cfg.interval}&range=${cfg.range}`;
    const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store' });
    const data = await response.json();

    const result = data?.chart?.result?.[0];
    const quote = result?.indicators?.quote?.[0];
    if (!quote || !result.timestamp) return [];

    let bars = result.timestamp
      .map((ts: number, i: number) => ({
        time: ts, open: quote.open[i], high: quote.high[i],
        low: quote.low[i], close: quote.close[i], volume: quote.volume?.[i] || 0,
      }))
      .filter((b: any) => b.close != null && b.open != null && b.high != null && b.low != null);

    if (interval === '4h') bars = aggregateBars(bars, 4 * 3600);

    return bars.slice(-limit);
  } catch (error) {
    console.error(`❌ Yahoo OHLC Error for ${symbol}:`, error);
    return [];
  }
}