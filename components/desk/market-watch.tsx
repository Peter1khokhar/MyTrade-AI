'use client';

import { useDesk } from '@/lib/context/desk-context';
import { getPricePrecision } from '@/lib/market/instruments';
import { cn } from '@/lib/utils';
import { DecisionBadge } from './decision-badge';
import { freshness, spreadText } from './quote';

const TREND = { BULLISH: ['Up', 'text-long'], BEARISH: ['Down', 'text-short'] } as const;

/** Dashboard table of the scanned markets. Choosing a row changes the analyst and the chart beside it. */
export function MarketWatch({ selected, onSelect }: { selected: string; onSelect: (p: string) => void }) {
  const { items, ticks, scanFailed } = useDesk();
  const th = 'px-3 py-2.5 text-right font-medium';
  return (
    <section className="panel flex min-w-0 flex-col overflow-hidden" aria-label="Market watch">
      <h2 className="border-b border-border px-5 py-3.5 text-[17px] font-semibold">Market watch</h2>
      {!items ? (
        <div className="space-y-3 p-5">{scanFailed ? <p className="text-sm text-slate-500">The scan failed. It will be tried again in a minute.</p> : [0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-7" />)}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-slate-500">
                <th className="px-5 py-2.5 text-left font-medium">Market</th>
                <th className={th}>Price</th>
                <th className={th}>Change</th>
                <th className={cn(th, 'max-md:hidden')}>Spread</th>
                <th className={cn(th, 'max-sm:hidden')}>4H trend</th>
                <th className={cn(th, 'max-md:hidden')}>Updated</th>
                <th className="px-5 py-2.5 text-right font-medium">Reading</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((i) => {
                const t = ticks.find((x) => x.symbol === i.pair);
                const price = t?.price ?? i.price;
                const change = t?.changePercent ?? i.changePercent;
                const trend = TREND[i.desk?.steps[0].state as keyof typeof TREND];
                return (
                  <tr key={i.pair} onClick={() => onSelect(i.pair)} className={cn('cursor-pointer transition-colors hover:bg-accent', selected === i.pair && 'bg-secondary')}>
                    <td className="px-5 py-1">
                      <button type="button" aria-pressed={selected === i.pair} className="min-h-9 font-semibold">{i.pair}</button>
                    </td>
                    <td className="px-3 py-1 text-right font-mono text-[13px]">{price?.toFixed(getPricePrecision(i.pair)) ?? '—'}</td>
                    <td className={cn('px-3 py-1 text-right font-mono text-[13px]', change != null && (change >= 0 ? 'text-long' : 'text-short'))}>{change != null ? `${change >= 0 ? '+' : ''}${change.toFixed(2)}%` : '—'}</td>
                    <td className="px-3 py-1 text-right text-xs text-slate-500 max-md:hidden">{spreadText(t) || '—'}</td>
                    <td className={cn('px-3 py-1 text-right text-xs font-medium max-sm:hidden', trend?.[1] ?? 'text-slate-500')}>{trend?.[0] ?? (i.desk ? 'Flat' : '—')}</td>
                    <td className="px-3 py-1 text-right text-xs text-slate-500 max-md:hidden">{freshness(t) || '—'}</td>
                    <td className="px-5 py-1 text-right">{i.desk ? <DecisionBadge decision={i.desk.decision} side={i.desk.side} /> : <span className="text-xs text-slate-500">{i.marketOpen ? 'No data' : 'Closed'}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
