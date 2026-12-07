'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

interface MarketTick {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
}

function formatPrice(p: number) {
  if (p >= 1000) return p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (p >= 100) return p.toFixed(2);
  if (p >= 10) return p.toFixed(3);
  return p.toFixed(5);
}

function TickItem({ t }: { t: MarketTick }) {
  const up = t.changePercent >= 0;
  return (
    <div className="flex shrink-0 items-center gap-3 border-r border-slate-100 px-5 py-3 dark:border-slate-800/70">
      <span className="text-xs font-semibold text-slate-900 dark:text-white">{t.symbol}</span>
      <span className="font-mono text-[13px] text-slate-700 dark:text-slate-300">{formatPrice(t.price)}</span>
      <span
        className={cn(
          'rounded px-1.5 py-0.5 font-mono text-[11px] font-medium',
          up ? 'bg-green-500/10 text-green-600 dark:text-green-400' : 'bg-red-500/10 text-red-600 dark:text-red-400'
        )}
      >
        {up ? '+' : ''}
        {t.changePercent.toFixed(2)}%
      </span>
    </div>
  );
}

export function MarketTicker() {
  const [ticks, setTicks] = useState<MarketTick[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch('/api/market/ticker');
        const data = await res.json();
        if (alive && data.success) setTicks(data.data);
      } catch {
        /* keep last ticks */
      } finally {
        if (alive) setIsLoading(false);
      }
    };
    load();
    const id = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  if (isLoading) {
    return (
      <div className="panel flex h-[46px] items-center gap-6 overflow-hidden px-5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-3 w-28 shrink-0 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        ))}
      </div>
    );
  }

  if (ticks.length === 0) {
    return (
      <div className="panel px-5 py-3 text-center text-xs text-slate-500">Market data is temporarily unavailable.</div>
    );
  }

  return (
    <div className="panel group relative overflow-hidden">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-[var(--surface)] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-[var(--surface)] to-transparent" />
      <div className="flex w-max animate-ticker group-hover:[animation-play-state:paused]">
        {[...ticks, ...ticks].map((t, i) => (
          <TickItem key={`${t.symbol}-${i}`} t={t} />
        ))}
      </div>
    </div>
  );
}
