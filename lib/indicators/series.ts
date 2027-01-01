// Indicator lines for the chart. Every list matches the candles one to one; null where there is not enough history yet.

interface Bar { high: number; low: number; close: number }
type Line = (number | null)[];

/** Wilder smoothing, which RSI, ATR and ADX all use. Leading nulls are skipped. */
function wilder(v: Line, n: number): Line {
  const out: Line = v.map(() => null);
  const start = v.findIndex((x) => x !== null);
  if (start < 0 || v.length < start + n) return out;
  let avg = (v.slice(start, start + n) as number[]).reduce((a, b) => a + b, 0) / n;
  out[start + n - 1] = avg;
  for (let i = start + n; i < v.length; i++) out[i] = avg = (avg * (n - 1) + v[i]!) / n;
  return out;
}

function ema(v: Line, n: number): Line {
  const out: Line = v.map(() => null);
  const start = v.findIndex((x) => x !== null);
  if (start < 0 || v.length < start + n) return out;
  let e = (v.slice(start, start + n) as number[]).reduce((a, b) => a + b, 0) / n;
  out[start + n - 1] = e;
  const k = 2 / (n + 1);
  for (let i = start + n; i < v.length; i++) out[i] = e = v[i]! * k + e * (1 - k);
  return out;
}

export function rsi(bars: Bar[], n = 14): Line {
  const d = bars.map((b, i) => (i ? b.close - bars[i - 1].close : null));
  const up = wilder(d.map((x) => (x === null ? null : Math.max(x, 0))), n);
  const down = wilder(d.map((x) => (x === null ? null : Math.max(-x, 0))), n);
  return up.map((u, i) => (u === null ? null : u + down[i]! === 0 ? 50 : (100 * u) / (u + down[i]!)));
}

const trueRange = (bars: Bar[]): Line =>
  bars.map((b, i) => (i ? Math.max(b.high - b.low, Math.abs(b.high - bars[i - 1].close), Math.abs(b.low - bars[i - 1].close)) : null));

export const atr = (bars: Bar[], n = 14): Line => wilder(trueRange(bars), n);

export function adx(bars: Bar[], n = 14): Line {
  const plus: Line = [null], minus: Line = [null];
  for (let i = 1; i < bars.length; i++) {
    const up = bars[i].high - bars[i - 1].high, down = bars[i - 1].low - bars[i].low;
    plus.push(up > down && up > 0 ? up : 0);
    minus.push(down > up && down > 0 ? down : 0);
  }
  const t = atr(bars, n), p = wilder(plus, n), m = wilder(minus, n);
  return wilder(p.map((x, i) => (x === null || !t[i] ? null : x + m[i]! === 0 ? 0 : (100 * Math.abs(x - m[i]!)) / (x + m[i]!))), n);
}

export function macd(bars: Bar[]): { macd: Line; signal: Line; hist: Line } {
  const closes = bars.map((b) => b.close);
  const fast = ema(closes, 12), slow = ema(closes, 26);
  const line = slow.map((s, i) => (s === null ? null : fast[i]! - s));
  const signal = ema(line, 9);
  return { macd: line, signal, hist: signal.map((s, i) => (s === null ? null : line[i]! - s)) };
}
