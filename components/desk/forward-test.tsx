'use client';

import type { Performance, ForwardGroup } from '@/lib/use-performance';
import { cn } from '@/lib/utils';

const r = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(2)}R`;

const VERDICT: Record<ForwardGroup['verdict'], [string, string]> = {
  EARLY: ['Too early to say', 'text-slate-500'],
  PROFIT: ['In profit', 'text-long'],
  LOSS: ['Losing', 'text-short'],
  UNCLEAR: ['Not clear', 'text-warning'],
};

/** The one place that answers "do these signals make money?", from trades the app takes by itself. */
export function ForwardTest({ data }: { data: Performance['forward'] }) {
  const all = data.groups[0];
  const done = Math.min(100, Math.round((100 * all.trades) / data.needed));
  return (
    <section className="panel overflow-hidden" aria-label="Signal test">
      <div className="p-5">
        <h2 className="text-[17px] font-semibold">Do the signals make a profit?</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-500">
          The app takes every confirmed signal on paper by itself, without picking and without your risk limits. At least {data.needed} closed trades are needed before the answer means anything.
        </p>
        <div className="mt-4 flex items-center gap-3">
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={all.trades} aria-valuemin={0} aria-valuemax={data.needed} aria-label="Closed test trades">
            <span className="block h-full rounded-full bg-primary" style={{ width: `${done}%` }} />
          </span>
          <span className="font-mono text-sm">{all.trades}/{data.needed}</span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {data.since ? `Running since ${new Date(data.since).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}, ${data.open} open now.` : 'No confirmed signal has come yet. The first one starts the test.'}
        </p>
      </div>
      <div className="overflow-x-auto border-t border-border">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-slate-500">
              <th className="px-5 py-2.5 text-left font-medium">Signals</th>
              {['Closed', 'Won', 'Average a trade', 'Likely range', 'Total'].map((h) => <th key={h} className="px-3 py-2.5 text-right font-medium">{h}</th>)}
              <th className="px-5 py-2.5 text-right font-medium">Answer</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.groups.map((g) => (
              <tr key={g.name}>
                <td className="px-5 py-3 font-medium">{g.name}</td>
                <td className="px-3 py-3 text-right font-mono">{g.trades}</td>
                <td className="px-3 py-3 text-right font-mono">{g.winRate === null ? '—' : `${g.winRate}%`}</td>
                <td className="px-3 py-3 text-right font-mono">{g.avgR === null ? '—' : r(g.avgR)}</td>
                <td className="px-3 py-3 text-right font-mono">{g.low === null || g.high === null ? '—' : `${r(g.low)} to ${r(g.high)}`}</td>
                <td className="px-3 py-3 text-right font-mono">{g.trades ? r(g.totalR) : '—'}</td>
                <td className={cn('px-5 py-3 text-right font-semibold', VERDICT[g.verdict][1])}>{VERDICT[g.verdict][0]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
