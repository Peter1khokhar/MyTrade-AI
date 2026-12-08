import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth/auth';
import connectDB from '@/lib/db/connect';
import Signal from '@/lib/db/models/Signal';
import Trade from '@/lib/db/models/Trade';
import { runSignalEngine, toSignalDoc, MAX_HOLD_HOURS, EngineError } from '@/lib/ai/signal-engine';
import { AiProviderError } from '@/lib/ai/model';

export const maxDuration = 60;

const generateSchema = z.object({
  pair: z.string().min(3).max(12).transform((s) => s.toUpperCase()),
  timeframe: z.enum(['15m', '30m', '1h', '4h', '1d']),
});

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

    const { getLearningContext } = await import('@/lib/ai/get-learning-context');
    const learningContext = await getLearningContext(session.user.id).catch(() => undefined);

    const result = await runSignalEngine({ pair, timeframe, learningContext: learningContext || undefined });
    console.log(
      `[signal] ${pair} ${timeframe} model=${result.modelSignal} final=${result.signal} q=${result.qualityScore} c=${result.confidence}`
    );

    const savedSignal = await Signal.create({ userId: session.user.id, ...toSignalDoc(result) });

    // Only gated BUY/SELL signals become tracked trades.
    let createdTrade = null;
    if (result.signal !== 'HOLD' && result.levels) {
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
      },
      trade: createdTrade,
      autoTracked: !!createdTrade,
    });
  } catch (error) {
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
