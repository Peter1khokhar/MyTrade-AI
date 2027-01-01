'use client';

import { useState } from 'react';
import Link from 'next/link';
import { StrategyTable, TEST_NOTE } from '@/components/desk/strategy-panel';
import { ForwardTest } from '@/components/desk/forward-test';
import { usePerformance, type Performance } from '@/lib/use-performance';
import { cn } from '@/lib/utils';

const r = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(2)}R`;

function EquityCurve({ points }: { points: Performance['equity'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const all = [{ r: 0 }, ...points];
  const W = 800, H = 240, P = 12;
  const min = Math.min(...all.map((p) => p.r)), max = Math.max(...all.map((p) => p.r));
  const span = max - min || 1;
  const x = (i: number) => P + (i * (W - 2 * P)) / (all.length - 1);
  const y = (v: number) => H - P - ((v - min) * (H - 2 * P)) / span;
  const h = hover === null ? null : points[hover - 1];
  return (
    <div
      className="relative"
      onPointerMove={(e) => {
        const b = e.currentTarget.getBoundingClientRect();
        setHover(Math.max(1, Math.min(all.length - 1, Math.round(((e.clientX - b.left) / b.width) * (all.length - 1)))));
      }}
      onPointerLeave={() => setHover(null)}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-60 w-full" role="img" aria-label={`Total result after ${points.length} trades: ${r(all[all.length - 1].r)}`}>
        <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="var(--border)" vectorEffect="non-scaling-stroke" />
        <polyline points={all.map((p, i) => `${x(i)},${y(p.r)}`).join(' ')} fill="none" stroke="var(--primary)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} stroke="var(--muted-foreground)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
      </svg>
      <p className="h-5 text-xs text-slate-500">
        {h ? `${new Date(h.time).toLocaleDateString()} ${h.pair}: ${r(h.result)}, total ${r(h.r)}` : `Highest ${r(max)}, lowest ${r(min)}, now ${r(all[all.length - 1].r)}`}
      </p>
    </div>
  );
}

export default function PerformancePage() {
  const { data, error } = usePerformance();
  const o = data?.overall;
  const tiles = o && [
    ['Closed trades', String(o.trades), ''],
    ['Win rate', o.winRate === null ? '—' : `${o.winRate}%`, 'Trades that ended in profit'],
    ['Profit factor', o.profitFactor?.toFixed(2) ?? '—', 'Won ÷ lost. Above 1 is a profit'],
    ['Total result', o.trades ? r(o.totalR) : '—', '1R is the amount risked on a trade'],
    ['Largest drawdown', o.trades ? `${o.drawdownR.toFixed(2)}R` : '—', 'Biggest fall from a high point'],
  ];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight lg:text-[28px]">Performance</h1>
        <p className="mt-1 text-sm text-slate-500">Only real paper results, losses included. Nothing here is an estimate.</p>
      </div>
      {error ? (
        <p className="panel p-6 text-sm text-slate-500">{error}</p>
      ) : !data || !tiles ? (
        <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="panel p-5"><div className="skeleton h-28" /></div>)}</div>
      ) : (
        <>
          <ForwardTest data={data.forward} />
          <h2 className="text-[17px] font-semibold">Your own paper trades</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
            {tiles.map(([label, value, hint]) => (
              <div key={label} className="panel p-4">
                <p className="text-xs font-medium text-slate-500">{label}</p>
                <p className={cn('mt-2 font-mono text-2xl font-semibold leading-none', label === 'Total result' && o.totalR !== 0 && (o.totalR > 0 ? 'text-long' : 'text-short'))}>{value}</p>
                {hint && <p className="mt-2 text-xs text-slate-500">{hint}</p>}
              </div>
            ))}
          </div>
          <section className="panel p-5">
            <h2 className="mb-4 text-sm font-semibold">Result over time</h2>
            {data.equity.length > 1 ? (
              <EquityCurve points={data.equity} />
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">The curve appears after two closed trades.</p>
            )}
            {data.oldTrades > 0 && (
              <p className="mt-3 text-xs text-slate-500">
                {data.oldTrades} older trades are left out, because the first version of the app counted some results too high. They are still in the{' '}
                <Link href="/history" className="underline">journal</Link>.
              </p>
            )}
          </section>
          <section className="panel overflow-hidden">
            <h2 className="border-b border-border px-5 py-3.5 text-sm font-semibold">By strategy</h2>
            <StrategyTable data={data} />
            <p className="border-t border-border px-5 py-3 text-xs leading-relaxed text-slate-500">{TEST_NOTE(data.testing.days)}</p>
          </section>
        </>
      )}
    </div>
  );
}
