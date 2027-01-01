'use client';

import Link from 'next/link';
import { usePerformance, type Performance } from '@/lib/use-performance';
import type { DeskPast } from '@/lib/ai/desk-past';
import { cn } from '@/lib/utils';

const r = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(2)}R`;
const tone = (n: number) => (n > 0 ? 'text-long' : n < 0 ? 'text-short' : '');

/** Fewer results than this say nothing about a strategy, so it is still "Testing". */
const ENOUGH = 20;

function Past({ p }: { p: DeskPast }) {
  return (
    <>
      <span className={cn('font-mono', tone(p.avgR))}>{r(p.avgR)}</span>
      <span className="block text-[11px] text-slate-500">
        {p.won}% won, {p.trades} trades
      </span>
    </>
  );
}

export function StrategyTable({ data }: { data: Performance }) {
  const th = 'px-3 py-2.5 text-right font-medium';
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-slate-500">
            <th className="px-5 py-2.5 text-left font-medium">Strategy</th>
            <th className={th}>Your trades</th>
            <th className={th}>Won</th>
            <th className={th}>Profit factor</th>
            <th className={th}>Drawdown</th>
            <th className={th}>Past test, forex</th>
            <th className="px-5 py-2.5 text-right font-medium">Past test, gold, silver, bitcoin, oil</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {data.strategies.map((s) => {
            const test = data.testing.rows.find((x) => x.name === s.name);
            return (
              <tr key={s.name}>
                <td className="px-5 py-3 font-medium">
                  {s.name}
                  {s.trades < ENOUGH && <span className="ml-2 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-warning">Testing</span>}
                </td>
                <td className="px-3 py-3 text-right font-mono">{s.trades}</td>
                <td className="px-3 py-3 text-right font-mono">{s.winRate === null ? '—' : `${s.winRate}%`}</td>
                <td className="px-3 py-3 text-right font-mono">{s.profitFactor?.toFixed(2) ?? '—'}</td>
                <td className="px-3 py-3 text-right font-mono">{s.trades ? `${s.drawdownR.toFixed(2)}R` : '—'}</td>
                <td className="px-3 py-3 text-right">{test ? <Past p={test.forex} /> : '—'}</td>
                <td className="px-5 py-3 text-right">{test ? <Past p={test.other} /> : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export const TEST_NOTE = (days: number) =>
  `1R is the amount risked on a trade. The past test ran these rules on about ${days} days of prices after spread. That is short, so it is a first look and not proof. Forex lost money overall.`;

export function StrategyPanel() {
  const { data, error } = usePerformance();
  return (
    <section className="panel overflow-hidden" aria-label="Strategy performance">
      <header className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <h2 className="text-sm font-semibold">Strategy performance</h2>
        <Link href="/performance" className="text-xs font-medium text-slate-500 hover:text-foreground">
          All results
        </Link>
      </header>
      {data ? (
        <>
          <StrategyTable data={data} />
          <p className="border-t border-border px-5 py-3 text-xs leading-relaxed text-slate-500">{TEST_NOTE(data.testing.days)}</p>
        </>
      ) : error ? (
        <p className="p-5 text-sm text-slate-500">{error}</p>
      ) : (
        <div className="space-y-3 p-5">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-8" />)}</div>
      )}
    </section>
  );
}
