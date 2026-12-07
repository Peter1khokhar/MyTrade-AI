import { NextResponse } from 'next/server';
import connectDB from '@/lib/db/connect';
import User from '@/lib/db/models/User';
import Signal from '@/lib/db/models/Signal';
import Notification from '@/lib/db/models/Notification';
import { SUPPORTED_PAIRS } from '@/lib/market/biquote';
import { getKillzoneInfo, shouldGenerateSignal } from '@/lib/indicators/killzone';
import { runSignalEngine, toSignalDoc, type EngineResult } from '@/lib/ai/signal-engine';

export const maxDuration = 300;

const SCAN_TIMEFRAME = '15m' as const;
const AUTO_MIN_QUALITY = Number(process.env.SCANNER_MIN_QUALITY ?? 7);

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
  } catch {
    return false;
  }
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export async function GET(req: Request) {
  try {
    if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const killzone = getKillzoneInfo();
    if (!shouldGenerateSignal(true).allowed) {
      return NextResponse.json({ success: true, message: 'Outside killzone — no scanning', session: killzone.currentSession });
    }

    // 1) Analyse every market ONCE — the analysis is identical for every user.
    const setups: EngineResult[] = [];
    for (const pair of SUPPORTED_PAIRS) {
      try {
        const r = await runSignalEngine({ pair, timeframe: SCAN_TIMEFRAME, minQuality: AUTO_MIN_QUALITY });
        if (r.signal !== 'HOLD' && r.levels) setups.push(r);
      } catch (error) {
        console.error(`[scan] ${pair}:`, error instanceof Error ? error.message : error);
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
    }

    // 2) Fan the qualifying setups out to users.
    const users = setups.length ? await User.find({ isActive: true }) : [];
    let delivered = 0;
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    for (const r of setups) {
      const l = r.levels!;
      const doc = toSignalDoc(r);
      for (const user of users) {
        const dup = await Signal.findOne({ userId: user._id, pair: r.pair, signal: r.signal, createdAt: { $gte: oneHourAgo } });
        if (dup) continue;

        await Signal.create({ userId: user._id, ...doc });
        await Notification.create({
          userId: user._id,
          type: 'signal',
          title: `${r.signal} ${r.pair} · quality ${r.qualityScore}/10`,
          message: `${r.verdict.strategy} on ${r.pair} (${SCAN_TIMEFRAME}) — ${r.confidence}% confidence.`,
          isRead: false,
          pair: r.pair,
          signal: r.signal,
          confidence: r.confidence,
          entryPrice: l.entry,
          stopLoss: l.stopLoss,
          takeProfit: l.takeProfit1,
          timeframe: SCAN_TIMEFRAME,
          strategy: r.verdict.strategy,
          reason: r.verdict.reason,
          confluenceScore: `${r.qualityScore}/10`,
        });
        delivered++;

        if (user.telegramChatId) {
          const msg = [
            `<b>MyTrade AI · ${r.signal === 'BUY' ? '🟢 LONG' : '🔴 SHORT'} ${r.pair}</b> (${SCAN_TIMEFRAME})`,
            `Quality <b>${r.qualityScore}/10</b> · Confidence ${r.confidence}%`,
            `Entry ${l.entry}`,
            `Stop ${l.stopLoss}`,
            `TP1 ${l.takeProfit1} (${l.rr[0]}R) · TP2 ${l.takeProfit2} (${l.rr[1]}R) · TP3 ${l.takeProfit3} (${l.rr[2]}R)`,
            '',
            escapeHtml(r.verdict.reason),
          ].join('\n');
          await sendTelegramMessage(user.telegramChatId, msg);
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Scan completed',
      marketsScanned: SUPPORTED_PAIRS.length,
      setupsFound: setups.map((s) => `${s.pair} ${s.signal} q${s.qualityScore}`),
      delivered,
    });
  } catch (error) {
    console.error('[scan] failed:', error);
    return NextResponse.json({ success: false, error: 'Scan failed' }, { status: 500 });
  }
}
