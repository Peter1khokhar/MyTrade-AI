// ═══════════════════════════════════════════════════════════
// Market scan — runs the AI desk over live prices and ranks the markets.
// Answers are kept until the next 5M candle, shared by every user.
// ═══════════════════════════════════════════════════════════

import { checkCandles, DESK_MIN_BARS, readDesk, readFrame, type DeskDecision, type DeskRead } from '@/lib/ai/desk';
import { deskPast, type DeskPast } from '@/lib/ai/desk-past';
import { fetchBars } from '@/lib/market/bars';
import { getSingleTick, isMarketOpen } from '@/lib/market/biquote';
import { getAssetClass, roundPrice, type AssetClass } from '@/lib/market/instruments';
import { getNews, newsNear } from '@/lib/market/news';

/** The seven major pairs, plus gold. */
export const SCAN_PAIRS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'XAUTUSD'];

/** Used only when the feed gives no live spread (crypto and indices), as a share of price */
const TYPICAL_SPREAD: Record<AssetClass, number> = { FOREX: 1e-4, METAL: 2e-4, CRYPTO: 5e-4, INDEX: 1e-4, ENERGY: 5e-4 };

export interface DeskItem {
  pair: string;
  ok: boolean;
  /** Why there is no answer, when ok is false */
  problem?: string;
  price: number | null;
  changePercent: number | null;
  spread: number | null;
  spreadIsLive: boolean;
  /** Seconds since the last quote */
  ageSec: number | null;
  marketOpen: boolean;
  desk: DeskRead | null;
  /** High-impact news within half an hour */
  news: { title: string; currency: string; time: number } | null;
  /** False when the calendar could not be read */
  newsKnown: boolean;
  past: DeskPast | null;
  /** This strategy lost money on this kind of market in past testing, so its signals are for practice only */
  practice: boolean;
  checkedAt: number;
}

const FIVE_MIN = 300_000;
const saved = new Map<string, { item: DeskItem; until: number }>();
const pending = new Map<string, Promise<DeskItem>>();

async function build(pair: string): Promise<DeskItem> {
  const checkedAt = Date.now();
  const base: DeskItem = {
    pair, ok: false, price: null, changePercent: null, spread: null, spreadIsLive: false, ageSec: null,
    marketOpen: true, desk: null, news: null, newsKnown: false, past: null, practice: false, checkedAt,
  };
  const [tick, news] = await Promise.all([getSingleTick(pair), getNews()]);
  if (!tick || !(tick.price > 0)) return { ...base, problem: 'The live price is unavailable right now.' };

  const cls = getAssetClass(pair);
  const spread = tick.spread ?? tick.price * TYPICAL_SPREAD[cls];
  const nowSec = checkedAt / 1000;
  const near = newsNear(news, pair, nowSec);
  const live: DeskItem = {
    ...base,
    price: roundPrice(pair, tick.price),
    changePercent: tick.changePercent,
    spread,
    spreadIsLive: tick.spread !== undefined,
    ageSec: tick.ageSec ?? null,
    marketOpen: isMarketOpen(tick),
    news: near,
    newsKnown: news !== null,
  };
  if (!live.marketOpen) return { ...live, problem: 'This market is closed right now.' };

  const [h4, h1, m15, m5] = await Promise.all((['4h', '1h', '15m', '5m'] as const).map((tf) => fetchBars(pair, tf, tick.price)));
  const always = cls === 'CRYPTO';
  const problems = [
    ['4H', checkCandles(h4, 14400, DESK_MIN_BARS.h4, nowSec, always)],
    ['1H', checkCandles(h1, 3600, DESK_MIN_BARS.h1, nowSec, always)],
    ['15M', checkCandles(m15, 900, DESK_MIN_BARS.m15, nowSec, always)],
    ['5M', checkCandles(m5, 300, DESK_MIN_BARS.m5, nowSec, always)],
  ].filter(([, p]) => p);
  if (problems.length > 0) return { ...live, problem: `No signal, because the ${problems[0][0]} data is not good enough: ${problems[0][1]}.` };

  const desk = readDesk(pair, { h4: readFrame(h4), h1: readFrame(h1), m15: readFrame(m15), m5 }, tick.price, spread);
  if (near && (desk.decision === 'BUY' || desk.decision === 'SELL')) {
    desk.decision = 'CANDIDATE';
    desk.headline = 'Waiting for the news to pass';
    desk.reason = `The setup is ready, but ${near.currency} news (${near.title}) is within 30 minutes. Prices can jump past a stop, so wait.`;
    desk.missing.push(`${near.currency} news has passed`);
  }
  const past = deskPast(cls, desk.strategy);
  return { ...live, ok: true, desk, past, practice: past.avgR <= 0 };
}

export async function getDesk(pair: string): Promise<DeskItem> {
  const hit = saved.get(pair);
  if (hit && hit.until > Date.now()) return hit.item;
  let job = pending.get(pair);
  if (!job) {
    job = build(pair)
      .catch((e): DeskItem => {
        console.error(`[scan] ${pair}:`, e instanceof Error ? e.message : e);
        return {
          pair, ok: false, problem: 'This market could not be checked. It will be tried again shortly.', price: null, changePercent: null, spread: null,
          spreadIsLive: false, ageSec: null, marketOpen: true, desk: null, news: null, newsKnown: false, past: null, practice: false, checkedAt: Date.now(),
        };
      })
      .then((item) => {
        // The rules only see closed candles, so nothing changes before the next one closes.
        // The feed needs a few seconds to publish it.
        const nextCandle = (Math.floor(Date.now() / FIVE_MIN) + 1) * FIVE_MIN + 8_000;
        saved.set(pair, { item, until: item.ok ? nextCandle : Date.now() + 45_000 });
        return item;
      })
      .finally(() => pending.delete(pair));
    pending.set(pair, job);
  }
  return job;
}

const RANK: Record<DeskDecision, number> = { BUY: 4, SELL: 4, CANDIDATE: 3, WAIT: 2, SKIP: 1 };

/** Best opportunity first. */
export async function scanMarkets(pairs: string[] = SCAN_PAIRS): Promise<DeskItem[]> {
  const items: DeskItem[] = [];
  // Three at a time keeps the free price feed from dropping connections.
  const queue = [...pairs];
  await Promise.all(
    [0, 1, 2].map(async () => {
      for (let p = queue.shift(); p; p = queue.shift()) items.push(await getDesk(p));
    })
  );
  const rank = (i: DeskItem) => (i.desk ? RANK[i.desk.decision] * 1000 + i.desk.score : 0);
  return items.sort((a, b) => rank(b) - rank(a) || pairs.indexOf(a.pair) - pairs.indexOf(b.pair));
}
