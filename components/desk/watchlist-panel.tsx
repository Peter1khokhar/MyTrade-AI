'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus, Search } from 'lucide-react';
import { useDesk } from '@/lib/context/desk-context';
import { getPricePrecision } from '@/lib/market/instruments';
import { cn } from '@/lib/utils';
import { DecisionBadge } from './decision-badge';
import { freshness, spreadText } from './quote';

/** Scanned markets best first, then the user's own, then the rest. */
export function WatchlistPanel({ selected, onSelect }: { selected: string; onSelect: (p: string) => void }) {
  const { ticks, items } = useDesk();
  const [own, setOwn] = useState<string[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    fetch('/api/watchlist')
      .then((r) => r.json())
      .then((d) => d.success && setOwn(d.watchlist))
      .catch(() => {});
  }, []);

  const rows = useMemo(() => {
    const all = ticks.map((t) => t.symbol);
    const order = [...new Set([...(items?.map((i) => i.pair) ?? []), ...own.filter((p) => all.includes(p)), ...all])];
    const q = query.trim().toUpperCase();
    return order
      .filter((p) => p.includes(q))
      .map((pair) => ({ pair, tick: ticks.find((t) => t.symbol === pair), item: items?.find((i) => i.pair === pair) }));
  }, [ticks, items, own, query]);

  return (
    <section className="panel flex min-w-0 flex-col overflow-hidden" aria-label="Markets">
      <div className="relative shrink-0 border-b border-border p-2">
        <Search className="pointer-events-none absolute left-4.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-500" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search markets"
          aria-label="Search markets"
          className="h-10 w-full rounded-[9px] bg-secondary pl-8 pr-2 text-sm outline-none placeholder:text-slate-500 lg:h-8"
        />
      </div>
      <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
        {rows.length === 0 && <li className="p-4 text-sm text-slate-500">{query ? `No market matches “${query}”.` : 'Loading prices'}</li>}
        {rows.map(({ pair, tick, item }) => {
          const trend = item?.desk?.steps[0].state;
          const Trend = trend === 'BULLISH' ? ArrowUpRight : trend === 'BEARISH' ? ArrowDownRight : Minus;
          const up = (tick?.changePercent ?? 0) >= 0;
          return (
            <li key={pair}>
              <button
                type="button"
                onClick={() => onSelect(pair)}
                aria-pressed={selected === pair}
                className={cn('block w-full px-3.5 py-2.5 text-left transition-colors hover:bg-accent', selected === pair && 'bg-secondary shadow-[inset_2px_0_0_var(--primary)]')}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 text-[13px] font-semibold">
                    {pair}
                    {trend && (
                      <Trend className={cn('size-3.5', trend === 'BULLISH' ? 'text-long' : trend === 'BEARISH' ? 'text-short' : 'text-slate-500')} aria-label={`4H trend ${trend.toLowerCase()}`} />
                    )}
                  </span>
                  {item?.desk && item.desk.decision !== 'SKIP' ? <DecisionBadge decision={item.desk.decision} side={item.desk.side} /> : <span className="text-[11px] text-slate-500">{freshness(tick)}</span>}
                </span>
                {tick ? (
                  <span className="mt-0.5 flex items-baseline justify-between">
                    <span className="font-mono text-[13px]">{tick.price.toFixed(getPricePrecision(pair))}</span>
                    <span className={cn('font-mono text-xs', up ? 'text-long' : 'text-short')}>
                      {up ? '+' : ''}
                      {tick.changePercent.toFixed(2)}%
                    </span>
                  </span>
                ) : (
                  <span className="skeleton mt-2 block h-3.5 w-28" />
                )}
                {spreadText(tick) && <span className="mt-0.5 block text-[11px] text-slate-500">Spread {spreadText(tick)}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
