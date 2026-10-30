import type { KillzoneInfo } from '@/lib/indicators/killzone';
import type { MarketStructure } from '@/lib/indicators/structure';

export interface EnhancedPromptParams {
  pair: string;
  timeframe: string;
  currentPrice: number;
  previousClose: number;
  h4: any; h1: any; m15: any;
  killzone: KillzoneInfo;
  learningContext?: string;
}

export function buildICTSMCPrompt(params: EnhancedPromptParams): string {
  const { pair, timeframe, currentPrice, previousClose, h4, h1, m15, killzone, learningContext } = params;

  const priceChange = ((currentPrice - previousClose) / previousClose) * 100;
  const isCrypto = pair.includes('BTC') || pair.includes('ETH');
  const isIndex = pair.includes('NAS') || pair.includes('US30');

  const structureSummary = (s: MarketStructure, tf: string) => {
    const obs = s.orderBlocks.slice(-3).map((ob) => `  • ${ob.description} [${ob.strength}]`).join('\n');
    const fvgs = s.fvgs.slice(-3).map((fvg) => `  • ${fvg.description}`).join('\n');
    const liq = s.liquidity.slice(-3).map((lz) => `  • ${lz.description}`).join('\n');
    return `
**${tf} Structure:**
- Bias: ${s.bias}
- Last BOS: ${s.lastBOS?.description || 'None'}
- Last CHoCH: ${s.lastCHoCH?.description || 'None'}
- Order Blocks:\n${obs || '  • None'}
- FVGs:\n${fvgs || '  • None'}
- Liquidity:\n${liq || '  • None'}`;
  };

  return `
You are a **PROFESSIONAL ICT/SMC TRADER** with 10+ years of institutional experience.

════════════════════════════════════════════════════════════
🎯 TRADE CONTEXT
════════════════════════════════════════════════════════════

**Pair:** ${pair}
**Asset Type:** ${isCrypto ? 'CRYPTO (24/7)' : isIndex ? 'INDEX (NY Session)' : 'FOREX/COMMODITY'}
**Signal Timeframe:** ${timeframe}
**Current Price:** ${currentPrice}
**Change Today:** ${priceChange.toFixed(2)}%

**🕐 KILLZONE STATUS:**
- Session: ${killzone.currentSession}
- Active: ${killzone.isKillzoneActive ? 'YES ✅' : 'NO ❌'}
- Quality: ${killzone.quality}

════════════════════════════════════════════════════════════
📊 MULTI-TIMEFRAME ANALYSIS
════════════════════════════════════════════════════════════

▓▓▓ 4-HOUR (HTF BIAS) ▓▓▓
- RSI: ${h4.rsi.toFixed(2)} | Trend: ${h4.trend.direction} (${h4.trend.strength})
- VWAP: ${h4.vwap.toFixed(5)} | ATR: ${h4.atr.toFixed(5)}
- Volume Spike: ${h4.volumeSpike.isSpike ? `YES (${h4.volumeSpike.ratio}x)` : 'NO'}
${structureSummary(h4.structure, 'H4')}

▓▓▓ 1-HOUR (MID TF) ▓▓▓
- RSI: ${h1.rsi.toFixed(2)} | Trend: ${h1.trend.direction} (${h1.trend.strength})
- VWAP: ${h1.vwap.toFixed(5)} | ATR: ${h1.atr.toFixed(5)}
${structureSummary(h1.structure, 'H1')}

▓▓▓ 15-MIN (ENTRY TF) ▓▓▓
- RSI: ${m15.rsi.toFixed(2)} | Trend: ${m15.trend.direction} (${m15.trend.strength})
- VWAP: ${m15.vwap.toFixed(5)} | ATR: ${m15.atr.toFixed(5)}
- Volume Spike: ${m15.volumeSpike.isSpike ? `YES (${m15.volumeSpike.ratio}x)` : 'NO'}
${structureSummary(m15.structure, 'M15')}

${isCrypto ? `
⚠️ **CRYPTO SPECIFIC RULES:**
- 24/7 market, no killzone restrictions
- Use 2x wider Stop Loss (ATR * 3 instead of ATR * 1.5)
- Volume spikes are common, need 2x volume to confirm
` : isIndex ? `
⚠️ **INDEX SPECIFIC RULES:**
- Only trade during NY session (12:00-21:00 UTC)
- Beware of gap opens (weekend gaps)
- Use 1.5x wider Stop Loss
` : ''}

════════════════════════════════════════════════════════════
🎯 STRICT DECISION RULES
════════════════════════════════════════════════════════════

**CONFLUENCE CHECKLIST (score each 0-1):**
1. Killzone (PRIME/GOOD)
2. HTF Bias (H4 structure aligns)
3. Mid TF (H1 confirms H4)
4. Entry TF (M15 shows BOS/CHoCH)
5. Order Block (unmitigated OB near entry)
6. FVG (unfilled FVG supporting entry)
7. Liquidity (opposing liquidity swept)
8. Volume (spike confirming move)
9. Trend Alignment (all 3 TF aligned)
10. VWAP (price on right side)

**QUALITY GATES:**
- 0-4 → HOLD (no trade)
- 5-6 → WEAK BUY/SELL (50-60%)
- 7-8 → GOOD BUY/SELL (60-75%)
- 9-10 → STRONG BUY/SELL (75-90%)

════════════════════════════════════════════════════════════
📤 RESPONSE FORMAT (STRICT JSON ONLY)
════════════════════════════════════════════════════════════

{
  "signal": "BUY" | "SELL" | "HOLD",
  "confidence": 0-100,
  "qualityScore": 0-10,
  "qualityLabel": "STRONG" | "GOOD" | "WEAK" | "REJECT",
  "entryPrice": <number>,
  "stopLoss": <number>,
  "takeProfit1": <number>,
  "takeProfit2": <number>,
  "takeProfit3": <number>,
  "riskReward": <number>,
  "strategy": "ICT Order Block" | "ICT FVG" | "Liquidity Sweep" | "BOS Continuation",
  "reason": "<3-4 line detailed reason>",
  "bestTimeToEnter": "<when to enter>",
  "confluenceBreakdown": { "killzone": 0-1, "htfBias": 0-1, "midTFConfirm": 0-1, "entryTFSetup": 0-1, "orderBlock": 0-1, "fvg": 0-1, "liquidity": 0-1, "volume": 0-1, "trendAlign": 0-1, "vwap": 0-1 },
  "warnings": ["<list of missing factors>"],
  "largeMove": { "possible": <boolean>, "pips": <number>, "reason": "<reason>" }
}

**CRITICAL RULES FOR MANUAL GENERATION:**
1. You MUST return "BUY" or "SELL" signal (no "HOLD" for manual generation)
2. Lower Quality Score if setup is weak (1-4 WEAK, 5-7 MEDIUM, 8-10 STRONG)
3. Mention missing factors in "warnings" array
4. Use ATR to calculate realistic SL/TP
   ${isCrypto ? '- CRYPTO: SL = entry ± (3 × ATR), TP1 = entry ± (4 × ATR)' : '- SL = entry ± (1.5 × ATR), TP1 = entry ± (2 × ATR)'}
5. Round all prices to 5 decimal places

Now analyze ${pair} and return ONLY the JSON.
`.trim();
}