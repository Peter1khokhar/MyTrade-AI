'use client';

import Link from 'next/link';
import { useEffect, useId, useState } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useDesk, type LiveTick } from '@/lib/context/desk-context';
import { getPricePrecision } from '@/lib/market/instruments';
import { cn } from '@/lib/utils';
import { freshness } from './quote';

const W = 240;
const H = 64;

/** Real hourly closes, drawn as one line with its last point marked. */
function Sparkline({ closes }: { closes: number[] }) {
  const id = useId();
  const min = Math.min(...closes);
  const span = Math.max(...closes) - min || 1;
  const pts = closes.map((c, i) => [(i / (closes.length - 1)) * (W - 8) + 2, H - 8 - ((c - min) / span) * (H - 16)]);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [lx, ly] = pts[pts.length - 1];
  return (
    <span className="relative block">
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-16 w-full" role="img" aria-label="Price over the last 48 hourly candles">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`${pts[0][0]},${H} ${line} ${lx},${H}`} fill={`url(#${id})`} />
      <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
      <span className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-current" style={{ left: `${(lx / W) * 100}%`, top: `${(ly / H) * 100}%` }} aria-hidden />
    </span>
  );
}

export function MarketCard({ tick }: { tick: LiveTick }) {
  const [closes, setCloses] = useState<number[] | null>(null);
  const pair = tick.symbol;
  useEffect(() => {
    let gone = false;
    fetch(`/api/market/candles?pair=${pair}&tf=1h`)
      .then((r) => r.json())
      .then((d) => !gone && setCloses(d.success ? d.bars.slice(-48).map((b: { close: number }) => b.close) : []))
      .catch(() => !gone && setCloses([]));
    return () => {
      gone = true;
    };
  }, [pair]);
  const up = tick.changePercent >= 0;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <Link
      href={`/markets?pair=${pair}`}
      className={cn('panel glow-edge group block min-w-0 overflow-hidden p-4 transition-colors hover:border-primary/40', up ? '[--glow:var(--long)]' : '[--glow:var(--short)]')}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{pair}</span>
          <span className="block text-xs text-slate-500">{freshness(tick) || 'Price'}</span>
        </span>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary transition-colors group-hover:bg-primary group-hover:text-primary-foreground" aria-hidden>
          <ArrowUpRight className="size-4" />
        </span>
      </span>
      <span className="mt-3 block truncate text-xl font-semibold tabular-nums sm:text-2xl">{tick.price.toFixed(getPricePrecision(pair))}</span>
      <span className={cn('mt-1 flex items-center gap-1 text-xs font-medium', up ? 'text-long' : 'text-short')}>
        <Arrow className="size-3.5" aria-hidden /> {up ? '+' : ''}
        {tick.changePercent.toFixed(2)}%
      </span>
      <span className={cn('mt-2 block', up ? 'text-long' : 'text-short')}>
        {closes === null ? <span className="skeleton block h-16" /> : closes.length > 1 ? <Sparkline closes={closes} /> : <span className="flex h-16 items-center text-xs text-slate-500">No chart right now</span>}
      </span>
    </Link>
  );
}

/** The four markets that moved most. Chosen once per visit, so cards do not jump around while prices update. */
export function MarketCards() {
  const { ticks, ticksLoaded } = useDesk();
  const [picked, setPicked] = useState<string[] | null>(null);
  if (!picked && ticks.length > 0) {
    // PAXGUSD follows gold, which is already in the list as XAUTUSD.
    setPicked(ticks.filter((t) => t.symbol !== 'PAXGUSD').sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent)).slice(0, 4).map((t) => t.symbol));
  }
  if (ticksLoaded && ticks.length === 0) return null;
  return (
    <section aria-labelledby="movers">
      <h2 id="movers" className="mb-3 text-lg font-semibold">Biggest moves</h2>
      <div className="grid grid-cols-2 gap-3 lg:gap-4 xl:grid-cols-4">
        {picked
          ? picked.map((p) => {
              const t = ticks.find((x) => x.symbol === p);
              return t && <MarketCard key={p} tick={t} />;
            })
          : [0, 1, 2, 3].map((i) => <div key={i} className="panel h-[204px] p-4"><div className="skeleton h-5 w-24" /></div>)}
      </div>
    </section>
  );
}
