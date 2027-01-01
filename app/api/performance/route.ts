import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { DESK_PAST, DESK_PAST_DAYS } from '@/lib/ai/desk-past';
import { STRATEGY_LABEL, type StrategyId } from '@/lib/ai/playbook';
import connectDB from '@/lib/db/connect';
import { getAssetClass } from '@/lib/market/instruments';
import { SYSTEM_USER } from '@/lib/trades/system-user';
import Trade from '@/lib/db/models/Trade';

interface Row { r: number }

function summarise(rows: Row[]) {
  const won = rows.filter((x) => x.r > 0);
  const gain = won.reduce((a, x) => a + x.r, 0);
  const loss = -rows.filter((x) => x.r < 0).reduce((a, x) => a + x.r, 0);
  let sum = 0, peak = 0, drawdown = 0;
  for (const x of rows) {
    sum += x.r;
    peak = Math.max(peak, sum);
    drawdown = Math.max(drawdown, peak - sum);
  }
  const n2 = (n: number) => Number(n.toFixed(2));
  return {
    trades: rows.length,
    winRate: rows.length ? Math.round((100 * won.length) / rows.length) : null,
    /** Null when nothing was lost yet, because the ratio has no meaning then */
    profitFactor: loss > 0 ? n2(gain / loss) : null,
    totalR: n2(sum),
    drawdownR: n2(drawdown),
  };
}

/** Fewer trades than this cannot tell skill from luck. */
const ENOUGH_TRADES = 100;

type Verdict = 'EARLY' | 'PROFIT' | 'LOSS' | 'UNCLEAR';

/** Profit or loss is only claimed when the whole 95% range of the average result lies on one side of zero. */
function judge(rs: number[]): { avgR: number | null; low: number | null; high: number | null; verdict: Verdict } {
  const n = rs.length;
  if (n < 2) return { avgR: rs[0] ?? null, low: null, high: null, verdict: 'EARLY' };
  const avg = rs.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(rs.reduce((a, b) => a + (b - avg) ** 2, 0) / (n - 1));
  const half = (1.96 * sd) / Math.sqrt(n);
  const n2 = (x: number) => Number(x.toFixed(2));
  return { avgR: n2(avg), low: n2(avg - half), high: n2(avg + half), verdict: n < ENOUGH_TRADES ? 'EARLY' : avg - half > 0 ? 'PROFIT' : avg + half < 0 ? 'LOSS' : 'UNCLEAR' };
}

const GROUPS: { name: string; has: (pair: string, tf: string) => boolean }[] = [
  { name: 'Everything', has: () => true },
  { name: 'Forex, 15m', has: (p, tf) => tf === '15m' && getAssetClass(p) === 'FOREX' },
  { name: 'Gold, silver, oil, bitcoin, 15m', has: (p, tf) => tf === '15m' && getAssetClass(p) !== 'FOREX' },
  { name: 'Daily breakouts, no forex', has: (_, tf) => tf === '1d' },
];

/** The app's own trades: every confirmed setup, taken on paper without picking. */
async function forwardTest() {
  const trades = await Trade.find({ userId: SYSTEM_USER }).sort({ exitTime: 1 }).select('pair timeframe status rResult createdAt').lean();
  const closed = trades.filter((t) => t.status === 'CLOSED' && t.rResult != null);
  return {
    since: trades.length ? new Date(Math.min(...trades.map((t) => +t.createdAt))) : null,
    open: trades.filter((t) => t.status === 'ACTIVE').length,
    needed: ENOUGH_TRADES,
    groups: GROUPS.map(({ name, has }) => {
      const rs = closed.filter((t) => has(t.pair, t.timeframe)).map((t) => t.rResult!);
      return { name, ...summarise(rs.map((r) => ({ r }))), ...judge(rs) };
    }),
  };
}

/** The user's own closed paper trades, plus what each strategy did in past testing. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Please sign in' }, { status: 401 });
  try {
    await connectDB();
    const trades = await Trade.find({ userId: session.user.id, status: 'CLOSED', rResult: { $ne: null } })
      .sort({ exitTime: 1 })
      .select('pair direction timeframe strategy setup rResult exitTime')
      .lean();
    // Trades without a setup were made by the old engine, and some of their results were counted too high.
    const now = trades.filter((t) => t.setup);
    const rows = now.map((t) => ({ r: t.rResult!, strategy: t.strategy || 'Other' }));

    let sum = 0;
    const names = [...new Set([...(Object.keys(STRATEGY_LABEL) as StrategyId[]).map((id) => STRATEGY_LABEL[id]), ...rows.map((r) => r.strategy)])];
    return NextResponse.json({
      success: true,
      forward: await forwardTest(),
      overall: summarise(rows),
      oldTrades: trades.length - now.length,
      equity: now.map((t) => ({ time: t.exitTime, r: Number((sum += t.rResult!).toFixed(2)), pair: t.pair, result: t.rResult })),
      strategies: names.map((name) => ({ name, ...summarise(rows.filter((r) => r.strategy === name)) })),
      testing: {
        days: DESK_PAST_DAYS,
        rows: (Object.keys(STRATEGY_LABEL) as StrategyId[]).map((id) => ({ name: STRATEGY_LABEL[id], forex: DESK_PAST.FOREX[id], other: DESK_PAST.OTHER[id] })),
      },
    });
  } catch (e) {
    console.error('[performance]', e);
    return NextResponse.json({ success: false, message: 'Your results could not be loaded.' }, { status: 500 });
  }
}
