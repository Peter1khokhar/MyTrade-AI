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
      };
    }

    // Forex & Commodities ke liye Biquote
    const deltaPair = getDeltaPair(symbol);
    const data: any = await bq.tick(deltaPair);
    if (!data) return null;
    return {
      symbol, displaySymbol: getDisplayName(symbol), deltaPair,
      price: data.mid || 0, change: data.dayDiff || 0,
      changePercent: data.dayDiffPercent || 0, high: data.dayHigh, low: data.dayLow,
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
    const bars: any = await (bq as any).ohlc(deltaPair, { interval: interval as any, limit });
    return bars || [];
  } catch (error) {
    console.error(`❌ Error fetching OHLC for ${symbol}:`, error);
    return [];
  }
}

export async function getOHLCWithVolume(symbol: string, interval = '15m', limit = 100): Promise<any[]> {
  try {
    const yahooSymbol = getYahooSymbol(symbol);
    const yahooInterval = interval === '15m' ? '15m' : interval;
    const range = interval === '15m' ? '5d' : '1mo'; // Range badha di taaki 100 candles mil sakein
    
    const url = `https://query2.finance.yahoo.com/v8/finance/chart/${yahooSymbol}?interval=${yahooInterval}&range=${range}`;
    const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const data = await response.json();
    
    if (!data.chart.result || !data.chart.result[0]) return []; // Null check
    
    const result = data.chart.result[0];
    const quote = result.indicators.quote[0];
    
    if (!quote || !result.timestamp) return []; // Data missing check
    
    return result.timestamp.map((ts: number, i: number) => ({
      time: ts, open: quote.open[i], high: quote.high[i],
      low: quote.low[i], close: quote.close[i], volume: quote.volume[i] || 0,
    })).filter((b: any) => b.close !== null && b.close !== undefined);
  } catch (error) {
    console.error(`❌ Yahoo OHLC Error for ${symbol}:`, error);
    return [];
  }
}