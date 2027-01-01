import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import connectDB from '@/lib/db/connect';
import Trade from '@/lib/db/models/Trade';
import { fetchBars } from '@/lib/market/bars';
import { getSingleTick, INTERVAL_SECONDS } from '@/lib/market/biquote';
import { adviseTrade } from '@/lib/trades/advice';

export const maxDuration = 60;

const MAX_TRADES = 12;

/** What to do with each open trade right now. Separate from /api/trades so the dashboard never waits for prices. */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: 'Please log in' }, { status: 401 });
    }

    await connectDB();
    const trades = await Trade.find({ userId: session.user.id, status: 'ACTIVE' }).sort({ createdAt: -1 }).limit(MAX_TRADES).lean();

    // Trades on the same market share one price and one set of candles.
    const ticks = new Map<string, ReturnType<typeof getSingleTick>>();
    const candles = new Map<string, ReturnType<typeof fetchBars>>();

    const items = await Promise.all(
      trades.map(async (trade) => {
        try {
          if (!ticks.has(trade.pair)) ticks.set(trade.pair, getSingleTick(trade.pair));
          const price = (await ticks.get(trade.pair))?.price;
          if (!price) return { trade, advice: null };
          const key = `${trade.pair}:${trade.timeframe}`;
          if (!candles.has(key)) candles.set(key, fetchBars(trade.pair, trade.timeframe, price));
          const bars = await candles.get(key)!;
          // Without candles there is no way to tell whether the market turned, so give no advice.
          if (bars.length < 25) return { trade, advice: null };
          return { trade, advice: adviseTrade(trade, price, bars, INTERVAL_SECONDS[trade.timeframe]) };
        } catch (e) {
          console.error(`[advice] ${trade.pair}:`, e instanceof Error ? e.message : e);
          return { trade, advice: null };
        }
      })
    );

    return NextResponse.json({ success: true, items });
  } catch (error) {
    console.error('[advice] failed:', error);
    return NextResponse.json({ success: false, message: 'Could not check your open trades' }, { status: 500 });
  }
}
