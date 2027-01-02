'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, CircleDashed, Newspaper, OctagonAlert, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { SCORE_LABEL, SCORE_WEIGHTS, type DeskScore, type StepState } from '@/lib/ai/desk';
import { useDesk } from '@/lib/context/desk-context';
import type { DeskItem } from '@/lib/market/scan';
import { getPricePrecision } from '@/lib/market/instruments';
import { cn } from '@/lib/utils';
import { DecisionBadge } from './decision-badge';
import { PracticeTag } from './practice-tag';

const STEP: Record<StepState, [string, string]> = {
  BULLISH: ['Bullish', 'bg-green-500/15 text-long'],
  BEARISH: ['Bearish', 'bg-red-500/15 text-short'],
  NEUTRAL: ['Neutral', 'bg-slate-500/10 text-slate-500'],
  READY: ['Ready', 'bg-green-500/15 text-long'],
  FORMING: ['Forming', 'bg-amber-500/10 text-warning'],
  NONE: ['None yet', 'bg-slate-500/10 text-slate-500'],
  CONFIRMED: ['Confirmed', 'bg-green-500/15 text-long'],
  PENDING: ['Pending', 'bg-amber-500/10 text-warning'],
};

/** What this strategy did in past testing, in one honest sentence. */
export function pastLine(item: DeskItem): string | null {
  const p = item.past;
  if (!p) return null;
  return `In past testing this strategy ${p.avgR > 0 ? 'made' : 'lost'} ${Math.abs(p.avgR).toFixed(2)}R a trade on average (${p.won}% of ${p.trades} trades won, about 11 weeks of prices).`;
}

export function AnalystPanel({ item }: { item: DeskItem | null }) {
  const { risk, refreshRisk } = useDesk();
  const [saving, setSaving] = useState(false);

  if (!item)
    return (
      <section className="panel glow-edge space-y-4 p-5" aria-label="AI analyst" aria-busy>
        <div className="skeleton h-5 w-32" />
        <div className="skeleton h-10 w-40" />
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-9" />)}
        <div className="skeleton h-24" />
      </section>
    );

  const d = item.desk;
  const fmt = (n: number) => n.toFixed(getPricePrecision(item.pair));
  const confirmed = d?.decision === 'BUY' || d?.decision === 'SELL';

  const track = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/desk/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pair: item.pair }) });
      const data = await res.json();
      if (data.success) toast.success(`${item.pair} is now tracked on paper.`);
      else toast.error(data.message);
      refreshRisk();
    } catch {
      toast.error('Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="panel glow-edge flex flex-col overflow-hidden" aria-label="AI analyst">
      <header className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <h2 className="text-sm font-semibold">AI market analyst</h2>
        <span className="font-mono text-sm font-semibold">{item.pair}</span>
      </header>

      {!d ? (
        <div className="p-5">
          <p className="text-sm font-medium">No answer right now</p>
          <p className="mt-1 text-sm text-slate-500">{item.problem}</p>
        </div>
      ) : (
        <div className="space-y-5 p-5">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-col items-start gap-2">
                <DecisionBadge decision={d.decision} side={d.side} size="lg" />
                {item.practice && d.levels && <PracticeTag />}
              </div>
              <p className="text-right font-mono text-2xl font-semibold leading-none" title="How many of the strategy's conditions are met. It is not a chance of winning.">
                {d.score}
                <span className="text-sm text-slate-500">/100</span>
                <span className="mt-1 block font-sans text-[11px] font-normal text-slate-500">setup score</span>
              </p>
            </div>
            <p className="mt-3 font-semibold">{d.headline}</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-500">{d.reason}</p>
          </div>

          {item.news && (
            <p className="flex gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed">
              <Newspaper className="size-4 shrink-0 text-warning" /> {item.news.currency} news within 30 minutes: {item.news.title}. Do not open new trades around it.
            </p>
          )}

          <ul className="divide-y divide-border border-y border-border">
            {d.steps.map((s) => (
              <li key={s.tf} className="flex items-center justify-between py-2 text-sm">
                <span>
                  <span className="inline-block w-10 font-mono text-xs text-slate-500">{s.tf}</span> {s.label}
                </span>
                <span className={cn('rounded-md px-2 py-0.5 text-xs font-semibold', STEP[s.state][1])}>{STEP[s.state][0]}</span>
              </li>
            ))}
          </ul>

          {d.levels && (
            <div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px] [&_dd]:whitespace-nowrap [&_dt]:whitespace-nowrap">
                {(
                  [
                    ['Entry', d.levels.entry, 'text-blue-600 dark:text-blue-400'],
                    ['Stop', d.levels.stopLoss, 'text-short'],
                    ['Target 1', d.levels.takeProfit1, 'text-long'],
                    ['Target 2', d.levels.takeProfit2, 'text-long'],
                  ] as const
                ).map(([k, v, tone]) => (
                  <div key={k} className="flex justify-between">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className={cn('font-mono font-semibold', tone)}>{fmt(v)}</dd>
                  </div>
                ))}
              </dl>
              {!confirmed && <p className="mt-2 text-xs text-warning">Confirmation required. These prices are only a plan until it comes.</p>}
            </div>
          )}

          <div className="space-y-4 text-sm">
            {d.confirmations.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-[13px] font-semibold">Why {d.side === 'BUY' ? 'buy' : 'sell'} is the side to watch</h3>
                <ul className="space-y-1">
                  {d.confirmations.map((t) => (
                    <li key={t} className="flex gap-2 text-slate-500">
                      <Check className="mt-0.5 size-4 shrink-0 text-long" /> {t}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {d.missing.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-[13px] font-semibold">Still missing</h3>
                <ul className="space-y-1">
                  {d.missing.map((t) => (
                    <li key={t} className="flex gap-2 text-slate-500">
                      <CircleDashed className="mt-0.5 size-4 shrink-0 text-warning" /> {t}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <h3 className="mb-1.5 text-[13px] font-semibold">When the idea is wrong</h3>
              <p className="flex gap-2 text-slate-500">
                <OctagonAlert className="mt-0.5 size-4 shrink-0 text-short" /> {d.invalidation}
              </p>
            </div>
          </div>

          <details className="text-xs text-slate-500">
            <summary className="cursor-pointer py-1 font-medium hover:text-foreground">How the score is made</summary>
            <ul className="mt-2 space-y-2">
              {(Object.keys(SCORE_WEIGHTS) as (keyof DeskScore)[]).map((k) => (
                <li key={k} className="flex items-center gap-3">
                  <span className="w-32 shrink-0">{SCORE_LABEL[k]}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                    <span className="block h-full rounded-full bg-blue-500" style={{ width: `${(100 * d.parts[k]) / SCORE_WEIGHTS[k]}%` }} />
                  </span>
                  <span className="w-10 text-right font-mono">
                    {d.parts[k]}/{SCORE_WEIGHTS[k]}
                  </span>
                </li>
              ))}
            </ul>
          </details>

          {pastLine(item) && (
            <p className={cn('rounded-xl p-3 text-xs leading-relaxed', item.past!.avgR > 0 ? 'bg-secondary' : 'border border-amber-500/30 bg-amber-500/10')}>
              {pastLine(item)} {item.past!.avgR <= 0 && 'Treat it as practice.'}
            </p>
          )}

          {confirmed && (
            <div>
              {risk && !risk.canTrade ? (
                <p className="flex gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs leading-relaxed">
                  <ShieldAlert className="size-4 shrink-0 text-short" />
                  <span>
                    {risk.reasons[0]} <Link href="/risk" className="font-semibold underline">Risk rules</Link>
                  </span>
                </p>
              ) : (
                <button type="button" onClick={track} disabled={saving || !risk} className="btn-primary h-11 w-full">
                  {saving ? 'Opening…' : 'Track this trade on paper'}
                </button>
              )}
            </div>
          )}
          <p className="text-[11px] text-slate-500">
            Rules decide, Gemini only explains. Checked {new Date(item.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            {!item.newsKnown && '. The news calendar could not be read, so check it yourself'}. Not financial advice.
          </p>
        </div>
      )}
    </section>
  );
}
