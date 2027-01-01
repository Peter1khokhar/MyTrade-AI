import { NextResponse } from 'next/server';
import { monitorActiveTrades } from '@/lib/trades/monitor';
import { runForwardTest } from '@/lib/trades/forward-test';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

/** Called every 15 minutes by .github/workflows/scan-markets.yml. */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const run = await runForwardTest();
    const settled = await monitorActiveTrades();
    return NextResponse.json({ success: true, ...run, closed: settled.closed });
  } catch (error) {
    console.error('[scan] failed:', error);
    return NextResponse.json({ success: false, error: 'Scan failed' }, { status: 500 });
  }
}
