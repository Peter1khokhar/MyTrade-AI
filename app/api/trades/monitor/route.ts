import { NextResponse } from 'next/server';
import connectDB from '@/lib/db/connect';
import Trade from '@/lib/db/models/Trade';
import Notification from '@/lib/db/models/Notification';
import { getSingleTick } from '@/lib/market/biquote';

export async function GET(req: Request) {
  try {
    // Security Check (Cron ke liye)
    const authHeader = req.headers.get('authorization');
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    // Sirf ACTIVE trades fetch karo
    const activeTrades = await Trade.find({ status: 'ACTIVE' });
    
    let updatedCount = 0;

    for (const trade of activeTrades) {
      try {
        const tick = await getSingleTick(trade.pair);
        if (!tick) continue;

        const currentPrice = tick.price;
        let newStatus = 'ACTIVE';
        let pipsResult = 0;

        // Logic: BUY ya SELL ke hisaab se TP/SL check karo
        if (trade.direction === 'BUY') {
          if (currentPrice >= trade.tp1) {
            newStatus = 'WIN';
            pipsResult = currentPrice - trade.entryPrice;
          } else if (currentPrice <= trade.sl) {
            newStatus = 'LOSS';
            pipsResult = currentPrice - trade.entryPrice; // Negative hoga
          }
        } else if (trade.direction === 'SELL') {
          if (currentPrice <= trade.tp1) {
            newStatus = 'WIN';
            pipsResult = trade.entryPrice - currentPrice;
          } else if (currentPrice >= trade.sl) {
            newStatus = 'LOSS';
            pipsResult = trade.entryPrice - currentPrice; // Negative hoga
          }
        }

        // Agar TP/SL hit hua, toh update karo
        if (newStatus !== 'ACTIVE') {
          trade.status = newStatus as any;
          trade.pipsResult = pipsResult;
          trade.exitTime = new Date();
          await trade.save();

          updatedCount++;

          // Notification bhejo
          await Notification.create({
            userId: trade.userId,
            type: 'trade_closed',
            title: `Trade ${newStatus}: ${trade.pair}`,
            message: `${trade.pair} ${trade.direction} trade closed at ${currentPrice.toFixed(5)}. Result: ${pipsResult > 0 ? '+' : ''}${pipsResult.toFixed(5)} pips.`,
            isRead: false,
          });
        }

      } catch (error) {
        console.error(`Error monitoring trade ${trade._id}:`, error);
      }
      
      // Rate limit delay
      await new Promise((resolve) => setTimeout(resolve, 200));
    }

    return NextResponse.json({
      success: true,
      message: 'Trades monitored',
      totalActive: activeTrades.length,
      updated: updatedCount,
    });

  } catch (error) {
    return NextResponse.json({ success: false, error: 'Monitor failed' }, { status: 500 });
  }
}