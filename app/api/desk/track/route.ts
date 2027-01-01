import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth/auth';
import { MAX_HOLD_HOURS } from '@/lib/ai/signal-engine';
import Trade from '@/lib/db/models/Trade';
import { SUPPORTED_PAIRS } from '@/lib/market/biquote';
import { getDesk } from '@/lib/market/scan';
import { correlationWarning, getRiskState } from '@/lib/trades/risk';

export const maxDuration = 60;

const bodySchema = z.object({ pair: z.string().transform((s) => s.toUpperCase()).refine((p) => SUPPORTED_PAIRS.includes(p)) });

/** Opens a paper trade from the desk's own plan. Levels never come from the browser. */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Please sign in' }, { status: 401 });
  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ success: false, message: 'Choose a valid market' }, { status: 400 });

  try {
    const { pair } = body.data;
    const [item, risk] = await Promise.all([getDesk(pair), getRiskState(session.user.id)]);
    const desk = item.desk;
    if (!desk?.levels || (desk.decision !== 'BUY' && desk.decision !== 'SELL') || desk.expiresAt * 1000 < Date.now())
      return NextResponse.json({ success: false, message: 'There is no confirmed setup on this market any more.' }, { status: 409 });
    const twin = correlationWarning(risk, pair, desk.side);
    if (!risk.canTrade || twin) return NextResponse.json({ success: false, message: risk.reasons[0] ?? twin }, { status: 409 });

    const l = desk.levels;
    const trade = await Trade.create({
      userId: session.user.id,
      pair,
      direction: desk.side,
      timeframe: '15m',
      entryPrice: l.entry,
      entryTime: new Date(),
      tp1: l.takeProfit1,
      tp2: l.takeProfit2,
      tp3: l.takeProfit3,
      sl: l.stopLoss,
      mfe: 0,
      mae: 0,
      maxExitTime: new Date(Date.now() + MAX_HOLD_HOURS['15m'] * 3600_000),
      status: 'ACTIVE',
      confidence: item.past?.won ?? 50,
      setup: 'CONFIRMED',
      strategy: desk.strategyName,
      reason: desk.reason,
    });
    return NextResponse.json({ success: true, trade }, { status: 201 });
  } catch (error) {
    console.error('[desk] track failed:', error);
    return NextResponse.json({ success: false, message: 'The paper trade could not be opened. Please try again.' }, { status: 500 });
  }
}
