import { NextResponse } from 'next/server';
import connectDB from '@/lib/db/connect';
import User from '@/lib/db/models/User';
import Signal from '@/lib/db/models/Signal';
import Notification from '@/lib/db/models/Notification';
import { getSingleTick, getOHLC, getOHLCWithVolume, getYahooSymbol, SUPPORTED_PAIRS } from '@/lib/market/biquote';
import { analyzeAllIndicators, type OHLCBar } from '@/lib/indicators/technical';
import { analyzeMarketStructure } from '@/lib/indicators/structure';
import { getKillzoneInfo, shouldGenerateSignal } from '@/lib/indicators/killzone';
import { buildICTSMCPrompt } from '@/lib/ai/prompts/ict-smc';
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

async function sendTelegramMessage(chatId: string, message: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !chatId) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: 'HTML' }),
    });
    return res.ok;
  } catch (error) { return false; }
}

async function fetchBarsWithVolume(pair: string, timeframe: string, limit = 100): Promise<OHLCBar[]> {
  try {
    const yahooBars = await getOHLCWithVolume(pair, timeframe, limit);
    if (yahooBars && yahooBars.length > 0) return yahooBars;
  } catch (err) {}
  
  const bqBars = await getOHLC(pair, timeframe, limit);
  return bqBars.map((b: any) => ({
    time: b.time, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0,
  }));
}

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get('authorization');
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const killzone = getKillzoneInfo();
    const zoneCheck = shouldGenerateSignal(true); 
    
    if (!zoneCheck.allowed) {
      return NextResponse.json({ success: true, message: 'Outside killzone — no scanning', session: killzone.currentSession });
    }

    const users = await User.find({ isActive: true });
    let totalScanned = 0, signalsGenerated = 0;

    for (const user of users) {
      // 👇 SAARE PAIRS SCAN KARO (User ki watchlist nahi)
      const watchlist = SUPPORTED_PAIRS.map((pair) => ({
        pair: pair,
        timeframe: '15m',
        isActive: true
      }));
      
      for (const item of watchlist) {
        totalScanned++;
        const { pair, timeframe } = item;

        try {
          const tick = await getSingleTick(pair);
          if (!tick) continue;

          const [barsH4, barsH1, barsM15] = await Promise.all([
            fetchBarsWithVolume(pair, '4h', 100),
            fetchBarsWithVolume(pair, '1h', 100),
            fetchBarsWithVolume(pair, '15m', 100),
          ]);

          if (!barsM15 || barsM15.length < 50) continue;

          const indH4 = analyzeAllIndicators(barsH4);
          const indH1 = analyzeAllIndicators(barsH1);
          const indM15 = analyzeAllIndicators(barsM15);
          const structH4 = analyzeMarketStructure(barsH4);
          const structH1 = analyzeMarketStructure(barsH1);
          const structM15 = analyzeMarketStructure(barsM15);

          const prompt = buildICTSMCPrompt({
            pair, timeframe, currentPrice: tick.price, previousClose: tick.price - tick.change,
            h4: { ...indH4, structure: structH4 }, h1: { ...indH1, structure: structH1 }, m15: { ...indM15, structure: structM15 },
            killzone,
          });

          const response = await ai.models.generateContent({
            model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
            contents: prompt,
            config: { responseMimeType: 'application/json', temperature: 0.2 },
          });

          const aiText = response.text || '';
          const jsonMatch = aiText.match(/\{[\s\S]*\}/);
          if (!jsonMatch) continue;

          const aiSignal = JSON.parse(jsonMatch[0]);

          if ((aiSignal.signal === 'BUY' || aiSignal.signal === 'SELL') && aiSignal.qualityScore >= 7) {
            // Spam Protection
            const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
            const existingSignal = await Signal.findOne({ userId: user._id, pair, signal: aiSignal.signal, createdAt: { $gte: oneHourAgo } });
            if (existingSignal) continue;

            signalsGenerated++;
            console.log(`[CRON] 🎯 High-quality signal: ${pair} ${aiSignal.signal}`);

            await Signal.create({
              userId: user._id, pair, timeframe, signal: aiSignal.signal, confidence: aiSignal.confidence,
              qualityScore: aiSignal.qualityScore, entryPrice: aiSignal.entryPrice, stopLoss: aiSignal.stopLoss,
              takeProfit1: aiSignal.takeProfit1, takeProfit2: aiSignal.takeProfit2, takeProfit3: aiSignal.takeProfit3,
              reason: aiSignal.reason, strategy: aiSignal.strategy, bestTimeToEnter: aiSignal.bestTimeToEnter,
              marketData: { currentPrice: tick.price, session: killzone.currentSession },
            });

            await Notification.create({
              userId: user._id, type: 'signal', title: `${aiSignal.signal} Signal: ${pair}`,
              message: `AI detected a ${aiSignal.signal} setup on ${pair} with ${aiSignal.confidence}% confidence.`,
              isRead: false, pair, signal: aiSignal.signal, confidence: aiSignal.confidence,
              entryPrice: aiSignal.entryPrice, stopLoss: aiSignal.stopLoss, takeProfit: aiSignal.takeProfit1,
              timeframe, strategy: aiSignal.strategy, reason: aiSignal.reason, confluenceScore: `${aiSignal.qualityScore}/10`,
            });

            if (user.telegramChatId) {
              const tgMessage = `
🚨 <b>MYTRADE AI SIGNAL</b> 🚨
<b>Pair:</b> ${pair}
<b>Direction:</b> ${aiSignal.signal === 'BUY' ? '🟢 BUY' : '🔴 SELL'}
<b>Quality:</b> ${aiSignal.qualityScore}/10 ⭐
<b>Entry:</b> ${aiSignal.entryPrice}
<b>SL:</b> ${aiSignal.stopLoss}
<b>TP1:</b> ${aiSignal.takeProfit1}
<b>Reason:</b> ${aiSignal.reason}`.trim();

              await sendTelegramMessage(user.telegramChatId, tgMessage);
            }
          }
        } catch (error) {
          console.error(`[CRON] Error scanning ${pair}:`, error);
        }
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    return NextResponse.json({ success: true, message: 'Scan completed', totalScanned, signalsGenerated });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Scan failed' }, { status: 500 });
  }
}