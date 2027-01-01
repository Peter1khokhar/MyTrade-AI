import User from '@/lib/db/models/User';
import Notification from '@/lib/db/models/Notification';
import { hit } from '@/lib/auth/rate-limit';
import { getPricePrecision } from '@/lib/market/instruments';
import type { DeskItem } from '@/lib/market/scan';
import { escapeHtml, sendTelegramMessage } from '@/lib/telegram/send';

/** Strategies that lost in past testing are recorded in the forward test, but nobody is alerted about them. */
const worthSending = (i: DeskItem) => !i.practice;

function telegramText(i: DeskItem): string {
  const d = i.desk!;
  const l = d.levels!;
  const f = (n: number) => n.toFixed(getPricePrecision(i.pair));
  return [
    `<b>MyTrade AI · ${d.side === 'BUY' ? '🟢 BUY' : '🔴 SELL'} ${i.pair}</b> (15m)`,
    `${escapeHtml(d.strategyName)}, setup score <b>${d.score}/100</b>`,
    `Entry ${f(l.entry)}`,
    `Stop ${f(l.stopLoss)}`,
    `Target 1 ${f(l.takeProfit1)} (${l.rr[0]}R), Target 2 ${f(l.takeProfit2)} (${l.rr[1]}R)`,
    '',
    escapeHtml(d.reason),
    '<i>Paper trading only, not financial advice.</i>',
  ].join('\n');
}

/** Tells every user about confirmed setups, once per market and side. Only the live site does this. */
export async function alertUsers(confirmed: DeskItem[]): Promise<number> {
  const setups = process.env.VERCEL_ENV === 'production' ? confirmed.filter(worthSending) : [];
  if (setups.length === 0) return 0;
  // Google accounts made before 2027-01-01 were saved as not active, although their address is proven.
  const users = await User.find({ $or: [{ isActive: true }, { isEmailVerified: true }] }).select('telegramChatId telegramConnected').lean();
  let delivered = 0;
  for (const i of setups) {
    const d = i.desk!;
    for (const user of users) {
      if (!(await hit(`alert:${user._id}:${i.pair}:${d.side}`, 1, 4 * 3600))) continue;
      await Notification.create({
        userId: user._id,
        type: 'signal',
        title: `${d.side} ${i.pair}, setup score ${d.score}/100`,
        message: `${d.strategyName} on the 15m chart. ${d.reason}`,
        isRead: false,
        pair: i.pair,
        signal: d.side,
        confidence: i.past?.won ?? 50,
        entryPrice: d.levels!.entry,
        stopLoss: d.levels!.stopLoss,
        takeProfit: d.levels!.takeProfit1,
        timeframe: '15m',
        strategy: d.strategyName,
        reason: d.reason,
        confluenceScore: `${d.score}/100`,
      });
      if (user.telegramConnected && user.telegramChatId) await sendTelegramMessage(user.telegramChatId, telegramText(i));
      delivered++;
    }
  }
  return delivered;
}
