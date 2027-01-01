import { after, NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { aiState } from '@/lib/ai/model';
import { SUPPORTED_PAIRS } from '@/lib/market/biquote';
import { getNews } from '@/lib/market/news';
import { getDesk, scanMarkets } from '@/lib/market/scan';
import { runForwardTest } from '@/lib/trades/forward-test';

export const maxDuration = 60;

/** Without ?pair: every scanned market, best first. With it: that market only. */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Please sign in' }, { status: 401 });

  const pair = new URL(req.url).searchParams.get('pair')?.toUpperCase();
  if (pair) {
    if (!SUPPORTED_PAIRS.includes(pair)) return NextResponse.json({ success: false, message: 'This market is not supported' }, { status: 400 });
    return NextResponse.json({ success: true, item: await getDesk(pair), ai: aiState() });
  }

  const [items, news] = await Promise.all([scanMarkets(), getNews()]);
  // While anyone has the app open, the forward test keeps running without a scheduler.
  after(() => runForwardTest().catch((e) => console.error('[forward]', e instanceof Error ? e.message : e)));
  const now = Date.now() / 1000;
  return NextResponse.json({
    success: true,
    items,
    ai: aiState(),
    news: news && news.filter((e) => e.time > now - 1800).slice(0, 5),
  });
}
