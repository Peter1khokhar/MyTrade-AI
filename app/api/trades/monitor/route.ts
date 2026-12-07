import { NextResponse } from 'next/server';
import { monitorActiveTrades } from '@/lib/trades/monitor';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const summary = await monitorActiveTrades();
    return NextResponse.json({ success: true, ...summary });
  } catch (error) {
    console.error('[monitor] failed:', error);
    return NextResponse.json({ success: false, error: 'Monitor failed' }, { status: 500 });
  }
}
