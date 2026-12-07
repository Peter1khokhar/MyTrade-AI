import type { KillzoneInfo } from '@/lib/indicators/killzone';
import type { MarketStructure } from '@/lib/indicators/structure';
import type { analyzeAllIndicators } from '@/lib/indicators/technical';
import type { AssetClass } from '@/lib/market/instruments';

export type Indicators = ReturnType<typeof analyzeAllIndicators>;

export interface FrameContext {
  role: 'HTF' | 'MID' | 'ENTRY';
  timeframe: string;
  ind: Indicators;
  structure: MarketStructure;
}

export interface PromptParams {
  pair: string;
  assetClass: AssetClass;
  signalTimeframe: string;
  currentPrice: number;
  changePct: number;
  frames: [FrameContext, FrameContext, FrameContext];
  killzone: KillzoneInfo;
  killzoneApplies: boolean;
  volumeReliable: boolean;
  learningContext?: string;
}

function fmt(n: number, price: number) {
  const d = price >= 1000 ? 2 : price >= 100 ? 3 : price >= 10 ? 4 : 5;
  return n.toFixed(d);
}

function frameBlock(f: FrameContext, price: number): string {
  const { ind, structure: s } = f;
  const atr = ind.atr || 1e-9;
  const away = (p: number) => `${((p - price) / atr).toFixed(1)} ATR`;

  const obs = s.orderBlocks
    .filter((o) => !o.mitigated)
    .slice(-3)
    .map((o) => `    - ${o.type} OB ${fmt(o.low, price)}–${fmt(o.high, price)} [${o.strength}] (${away((o.low + o.high) / 2)} from price)`)
    .join('\n');
  const fvgs = s.fvgs
    .filter((g) => !g.filled)
    .slice(-3)
    .map((g) => `    - ${g.type} FVG ${fmt(g.low, price)}–${fmt(g.high, price)} (${away((g.low + g.high) / 2)})`)
    .join('\n');
  const liq = s.liquidity
    .slice(-6)
    .map((l) => `    - ${l.type} @ ${fmt(l.price, price)} ${l.swept ? 'SWEPT' : 'resting'} (${away(l.price)})`)
    .join('\n');

  return `### ${f.role} — ${f.timeframe}
- Structure bias: ${s.bias}
- Last BOS: ${s.lastBOS ? `${s.lastBOS.direction} at ${fmt(s.lastBOS.brokenLevel, price)}` : 'none'}
- Last CHoCH: ${s.lastCHoCH ? `${s.lastCHoCH.direction} at ${fmt(s.lastCHoCH.brokenLevel, price)}` : 'none'}
- EMA trend: ${ind.trend.direction} (${ind.trend.strength}); EMA20 ${fmt(ind.ema20, price)}, EMA50 ${fmt(ind.ema50, price)}
- RSI(14): ${ind.rsi.toFixed(1)} | ATR(14): ${fmt(ind.atr, price)}
- VWAP: ${fmt(ind.vwap, price)} | Volume spike: ${ind.volumeSpike.isSpike ? `yes (${ind.volumeSpike.ratio}x)` : 'no'}
- Unmitigated order blocks:
${obs || '    - none'}
- Unfilled FVGs:
${fvgs || '    - none'}
- Liquidity pools:
${liq || '    - none'}`;
}

export function buildICTSMCPrompt(p: PromptParams): string {
  const [htf, mid, entry] = p.frames;

  return `You are a disciplined ICT / Smart Money Concepts analyst. Your job is to decide whether there is a high-probability trade on ${p.pair} right now, and to say "HOLD" when there is not. Saying HOLD on a mediocre setup is the correct, professional answer — most of the time the best trade is no trade.

## Context
- Instrument: ${p.pair} (${p.assetClass})
- Signal timeframe: ${p.signalTimeframe} (HTF ${htf.timeframe} → MID ${mid.timeframe} → ENTRY ${entry.timeframe})
- Current price: ${fmt(p.currentPrice, p.currentPrice)} (${p.changePct >= 0 ? '+' : ''}${p.changePct.toFixed(2)}% today)
- Session: ${p.killzone.currentSession}, killzone active: ${p.killzone.isKillzoneActive ? 'yes' : 'no'}, quality: ${p.killzone.quality}${
    p.killzoneApplies ? '' : ' (24/7 market — score the killzone factor as 1)'
  }
- Volume data: ${p.volumeReliable ? 'reliable' : 'NOT reliable for this instrument (spot FX has no centralised volume) — score volume and vwap as 0.5; they are excluded from the grade'}
- Indicator values are computed on CLOSED candles only.

## Market data
${frameBlock(htf, p.currentPrice)}

${frameBlock(mid, p.currentPrice)}

${frameBlock(entry, p.currentPrice)}
${p.learningContext ? `\n## Lessons from this trader's past results\n${p.learningContext}\n` : ''}
## How to decide
Score each confluence factor from 0 to 1 for the direction you choose (if HOLD, score them for the better of the two directions):
1. killzone — trading inside a London / New York killzone
2. htfBias — ${htf.timeframe} structure agrees with the direction
3. midTFConfirm — ${mid.timeframe} structure confirms the ${htf.timeframe} bias
4. entryTFSetup — ${entry.timeframe} shows a fresh BOS/CHoCH in the direction
5. orderBlock — price is at or reacting from an unmitigated order block in the direction
6. fvg — an unfilled FVG supports the entry
7. liquidity — opposing liquidity was swept before the move (stop hunt) and target liquidity is resting ahead
8. volume — volume confirms the move
9. trendAlign — EMA trend agrees across all three timeframes
10. vwap — price is on the correct side of VWAP

Rules:
- Never trade against the ${htf.timeframe} bias unless ${mid.timeframe} AND ${entry.timeframe} both show a CHoCH against it; if you do, say so in warnings.
- If price is in the middle of a range with no nearby order block, FVG or liquidity event, answer HOLD.
- If RSI is extreme (>75 or <25) in the trade direction on the entry timeframe, lower confidence and add a warning.
- Do NOT output any prices for entry, stop or targets — those are calculated from structure by the system.
- Be specific: reference the actual levels above in your reason.
- confidence is your honest probability (0–100) that price reaches 1.5R before the stop.

## Output
Return ONLY this JSON, no markdown:
{
  "signal": "BUY" | "SELL" | "HOLD",
  "confidence": <0-100>,
  "strategy": "<e.g. Liquidity sweep + OB, FVG continuation, BOS continuation>",
  "reason": "<3-5 sentences referencing concrete levels and timeframes>",
  "bestTimeToEnter": "<when/what confirmation to wait for>",
  "invalidation": "<what price action would invalidate the idea>",
  "warnings": ["<each missing factor or risk>"],
  "confluenceBreakdown": { "killzone": 0-1, "htfBias": 0-1, "midTFConfirm": 0-1, "entryTFSetup": 0-1, "orderBlock": 0-1, "fvg": 0-1, "liquidity": 0-1, "volume": 0-1, "trendAlign": 0-1, "vwap": 0-1 }
}`.trim();
}
