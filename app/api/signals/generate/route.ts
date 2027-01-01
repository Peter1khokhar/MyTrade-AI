import { after, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth/auth';
import { DAY, hit } from '@/lib/auth/rate-limit';
import { SIGNAL_LIFE_MS } from '@/lib/trades/signal-life';
import connectDB from '@/lib/db/connect';
import Signal from '@/lib/db/models/Signal';
import Trade from '@/lib/db/models/Trade';
import { runSignalEngine, toSignalDoc, MAX_HOLD_HOURS, EngineError, MarketClosedError } from '@/lib/ai/signal-engine';
import { AiProviderError } from '@/lib/ai/model';
import { refreshUserTrades } from '@/lib/trades/monitor';
import { getDesk, type DeskItem } from '@/lib/market/scan';
import { correlationWarning, getRiskState } from '@/lib/trades/risk';

export const maxDuration = 60;

const generateSchema = z.object({
  pair: z.string().min(3).max(12).transform((s) => s.toUpperCase()),
  timeframe: z.enum(['15m', '30m', '1h', '4h', '1d']),
});

/** The desk's setup in the form the engine takes. Null means the desk looked and found none. */
function deskPick({ desk, past }: DeskItem) {
  if (!desk || (desk.decision !== 'BUY' && desk.decision !== 'SELL' && desk.decision !== 'CANDIDATE')) return null;
  return {
    setup: { id: desk.strategy, side: desk.side, seen: desk.confirmations.slice(0, 4).join('; ') },
    past: past && { won: past.won, chance: past.won, avgR: past.avgR, trades: past.trades, proven: false },
  };
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: 'Please sign in' }, { status: 401 });
    }

    const validation = generateSchema.safeParse(await req.json().catch(() => null));
    if (!validation.success) {
      return NextResponse.json({ success: false, message: validation.error.issues[0].message }, { status: 400 });
    }
    const { pair, timeframe } = validation.data;

    await connectDB();

    const userId = session.user.id;
    if (!(await hit(`signal:${userId}`, 60, DAY)))
      return NextResponse.json({ success: false, message: 'You have used your 60 signals for today. They keep the free AI available for everyone.' }, { status: 429 });
    const { getLearningContext, getPastTrades } = await import('@/lib/ai/get-learning-context');
    const [learningContext, pastTrades, risk, deskItem] = await Promise.all([
      getLearningContext(userId).catch(() => undefined),
      getPastTrades(userId, pair, timeframe).catch(() => undefined),
      getRiskState(userId),
      timeframe === '15m' ? getDesk(pair) : null,
    ]);
    // Settle open trades in the background, so the next signal can learn from them.
    after(() => refreshUserTrades(userId));

    const result = await runSignalEngine({ pair, timeframe, learningContext: learningContext || undefined, suggest: true, pastTrades, desk: deskItem?.ok ? deskPick(deskItem) : undefined });
    console.log(
      `[signal] ${pair} ${timeframe} model=${result.modelSignal} final=${result.signal} q=${result.qualityScore} c=${result.confidence}`
    );

    const savedSignal = await Signal.create({ userId: session.user.id, ...toSignalDoc(result) });

    // Risk rules come after the analysis: the idea is always shown, but nothing new is opened past a limit.
    const blocked = result.signal === 'HOLD' ? [] : [...risk.reasons];
    const twin = result.signal === 'HOLD' ? null : correlationWarning(risk, pair, result.signal);
    if (twin) blocked.push(twin);
    if (deskItem?.news && result.signal !== 'HOLD') blocked.push(`${deskItem.news.currency} news (${deskItem.news.title}) is within 30 minutes. Wait for it to pass.`);

    // Every BUY/SELL is tracked on paper. Asking again while one is open must not count it twice.
    let createdTrade =
      result.signal === 'HOLD'
        ? null
        : await Trade.findOne({ userId, pair, timeframe, direction: result.signal, status: 'ACTIVE', maxExitTime: { $gt: new Date() } });
    if (!createdTrade && blocked.length === 0 && result.signal !== 'HOLD' && result.levels) {
      try {
        const l = result.levels;
        createdTrade = await Trade.create({
          userId: session.user.id,
          signalId: savedSignal._id,
          pair,
          direction: result.signal,
          timeframe,
          entryPrice: l.entry,
          entryTime: new Date(),
          tp1: l.takeProfit1,
          tp2: l.takeProfit2,
          tp3: l.takeProfit3,
          sl: l.stopLoss,
          mfe: 0,
          mae: 0,
          maxExitTime: new Date(Date.now() + MAX_HOLD_HOURS[timeframe] * 3600_000),
          status: 'ACTIVE',
          confidence: result.confidence,
          setup: result.setup === 'CONFIRMED' ? 'CONFIRMED' : 'SUGGESTION',
          strategy: result.verdict.strategy,
          reason: result.verdict.reason,
        });
      } catch (tradeError) {
        console.error('[signal] trade auto-create failed:', tradeError);
      }
    }

    return NextResponse.json({
      success: true,
      signal: {
        ...savedSignal.toObject(),
        holdReason: result.holdReason,
        modelSignal: result.modelSignal,
        qualityLabel: result.qualityLabel,
        rr: result.levels?.rr,
        stack: result.stack,
        practice: result.signal !== 'HOLD' && (result.market?.past?.avgR ?? 0) <= 0,
        blocked: createdTrade ? [] : blocked,
        expiresAt: result.signal === 'HOLD' ? null : new Date(Date.now() + SIGNAL_LIFE_MS[timeframe]),
      },
      trade: createdTrade,
      autoTracked: !!createdTrade,
    });
  } catch (error) {
    if (error instanceof MarketClosedError) return NextResponse.json({ success: false, closed: true, message: error.message }, { status: error.status });
    console.error('[signal] generation error:', error);
    const status = error instanceof EngineError || error instanceof AiProviderError ? error.status : 500;
    return NextResponse.json(
      {
        success: false,
        // Provider details (billing, keys) are for the operator's logs, not end users.
        message:
          error instanceof AiProviderError
            ? 'The AI signal service is temporarily unavailable. Please try again in a few minutes.'
            : error instanceof EngineError
            ? error.message
            : 'Signal generation failed. Please try again.',
      },
      { status }
    );
  }
}
