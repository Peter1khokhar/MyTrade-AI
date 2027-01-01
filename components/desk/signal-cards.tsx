'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useDesk } from '@/lib/context/desk-context';
import { getPricePrecision } from '@/lib/market/instruments';
import type { DeskItem } from '@/lib/market/scan';
import { SIGNAL_LIFE_MS } from '@/lib/trades/signal-life';
import { cn } from '@/lib/utils';
import { AnalystPanel, pastLine } from './analyst-panel';
import { DecisionBadge } from './decision-badge';
import { PracticeTag } from './practice-tag';
import { PriceChart } from './price-chart';

/** A signal the user asked for earlier, as /api/signals returns it */
interface OldSignal {
  _id: string;
  pair: string;
  timeframe: string;
  signal: 'BUY' | 'SELL' | 'HOLD';
  setup?: string;
  strategy?: string;
  reason: string;
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2?: number;
  createdAt: string;
}

const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const day = (iso: string) => new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const endOf = (s: OldSignal) => +new Date(s.createdAt) + (SIGNAL_LIFE_MS[s.timeframe] ?? 3600_000);

function Levels({ pair, rows }: { pair: string; rows: [string, number, string][] }) {
  return (
    <dl className="mt-4 grid grid-cols-4 gap-2 text-xs">
      {rows.map(([k, v, tone]) => (
        <div key={k} className="min-w-0">
          <dt className="text-slate-500">{k}</dt>
          <dd className={cn('mt-0.5 truncate font-mono text-[13px] font-semibold', tone)}>{v.toFixed(getPricePrecision(pair))}</dd>
        </div>
      ))}
    </dl>
  );
}

function Card({ title, sub, badge, foot, onOpen, className, children }: { title: string; sub: string; badge: ReactNode; foot: string; onOpen: () => void; className?: string; children: ReactNode }) {
  return (
    <button type="button" onClick={onOpen} className={cn('panel flex flex-col p-5 text-left transition-colors hover:bg-accent', className)}>
      <span className="flex w-full items-start justify-between gap-3">
        <span>
          <span className="block font-semibold">{title}</span>
          <span className="block text-xs text-slate-500">{sub}</span>
        </span>
        <span className="flex flex-col items-end gap-1.5">{badge}</span>
      </span>
      {children}
      <span className="mt-auto flex w-full items-center justify-between pt-4 text-xs text-slate-500">
        {foot} <span className="font-semibold text-foreground">Open details</span>
      </span>
    </button>
  );
}

function LiveCard({ item, now, isNew, onOpen }: { item: DeskItem; now: number; isNew: boolean; onOpen: () => void }) {
  const d = item.desk!;
  const l = d.levels;
  const left = Math.round((d.expiresAt - now / 1000) / 60);
  return (
    <Card
      title={item.pair}
      sub={d.strategyName}
      badge={<><DecisionBadge decision={d.decision} side={d.side} />{item.practice && <PracticeTag />}</>}
      foot={left > 0 ? `Expires in ${left} min` : 'Being checked again'}
      onOpen={onOpen}
      className={cn(d.decision === 'CANDIDATE' && 'border-dashed', isNew && 'animate-arrive')}
    >
      {l && <Levels pair={item.pair} rows={[['Entry', l.entry, 'text-primary'], ['Stop', l.stopLoss, 'text-short'], ['Target 1', l.takeProfit1, 'text-long'], ['Target 2', l.takeProfit2, 'text-long']]} />}
      <span className="mt-4 flex w-full justify-between text-xs">
        <span className="text-slate-500">Setup score</span>
        <span className="font-mono font-semibold">
          {d.score}/100{l && <span className="ml-3 font-normal text-slate-500">R:R 1:{l.rr[0]}</span>}
        </span>
      </span>
      <span className="mt-3 text-sm leading-relaxed text-slate-500">{d.reason}</span>
      {d.decision === 'CANDIDATE' && <span className="mt-2 text-xs font-medium text-warning">Confirmation required before this is a signal.</span>}
      {pastLine(item) && <span className="mt-2 text-xs leading-relaxed text-slate-500">{pastLine(item)}</span>}
    </Card>
  );
}

const TABS = ['Actionable', 'Candidate', 'Expired'] as const;
const EMPTY: Record<(typeof TABS)[number], string> = {
  Actionable: 'No market has a confirmed setup right now. Waiting is also a decision.',
  Candidate: 'No setup is close to confirmation right now.',
  Expired: 'Signals you asked for move here once they are too old to use.',
};

/** Live setups from the scanner, and the user's own signals that have run out. */
export function SignalCards({ brief }: { /** Leaves out the list of markets without a setup */ brief?: boolean }) {
  const { items, scanFailed, ticks } = useDesk();
  const [now, setNow] = useState(() => Date.now());
  const [tab, setTab] = useState<(typeof TABS)[number]>('Actionable');
  const [old, setOld] = useState<OldSignal[] | null>(null);
  const [open, setOpen] = useState<{ pair: string; old?: OldSignal } | null>(null);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (tab !== 'Expired') return;
    fetch('/api/signals?limit=30')
      .then((r) => r.json())
      .then((d) => setOld(d.success ? d.signals : []))
      .catch(() => setOld([]));
  }, [tab]);

  const id = (i: DeskItem) => `${i.pair}:${i.desk!.decision}:${i.desk!.strategy}`;
  const ready = items?.filter((i) => i.desk?.decision === 'BUY' || i.desk?.decision === 'SELL') ?? [];
  const candidates = items?.filter((i) => i.desk?.decision === 'CANDIDATE') ?? [];
  const rest = items?.filter((i) => !ready.includes(i) && !candidates.includes(i)) ?? [];
  const expired = old?.filter((s) => s.signal !== 'HOLD' && endOf(s) < now) ?? [];
  useEffect(() => {
    [...ready, ...candidates].forEach((i) => seen.current.add(id(i)));
  });

  const live = tab === 'Actionable' ? ready : candidates;
  const loading = tab === 'Expired' ? old === null : !items;
  const empty = tab === 'Expired' ? expired.length === 0 : live.length === 0;
  const count = { Actionable: items && ready.length, Candidate: items && candidates.length, Expired: old && expired.length };
  const openItem = open && !open.old ? items?.find((i) => i.pair === open.pair) ?? null : null;
  const price = open ? ticks.find((t) => t.symbol === open.pair)?.price ?? null : null;

  return (
    <section aria-label="Signals">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Live setups</h2>
          <p className="mt-1 text-sm text-slate-500">The scanner checks the seven major pairs and gold after every 5-minute candle.</p>
        </div>
        <div role="tablist" aria-label="Kind of signal" className="flex gap-1 rounded-[9px] bg-secondary p-1 max-sm:w-full">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn('h-10 rounded-[7px] px-3 text-[13px] font-medium transition-colors max-sm:flex-1 lg:h-8', tab === t ? 'bg-background text-foreground' : 'text-slate-500 hover:text-foreground')}
            >
              {t} {count[t] !== null && <span className="ml-0.5 font-mono text-xs text-slate-500">{count[t]}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        {loading ? (
          scanFailed ? (
            <p className="panel p-5 text-sm text-slate-500">The scan failed. It will be tried again in a minute.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="panel p-5"><div className="skeleton h-40" /></div>)}</div>
          )
        ) : empty ? (
          <p className="panel p-5 text-sm text-slate-500">{EMPTY[tab]}</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {tab === 'Expired'
              ? expired.map((s) => (
                  <Card key={s._id} title={`${s.pair} ${s.timeframe}`} sub={s.setup === 'SUGGESTION' ? 'Suggestion' : s.strategy ?? ''} badge={<DecisionBadge decision={s.signal as 'BUY' | 'SELL'} side={s.signal as 'BUY' | 'SELL'} />} foot={`Made ${day(s.createdAt)}, expired`} onOpen={() => setOpen({ pair: s.pair, old: s })} className="opacity-75">
                    <Levels pair={s.pair} rows={[['Entry', s.entryPrice, 'text-primary'], ['Stop', s.stopLoss, 'text-short'], ['Target 1', s.takeProfit1, 'text-long']]} />
                  </Card>
                ))
              : // eslint-disable-next-line react-hooks/refs -- only decides whether the arrival animation plays
                live.map((i) => <LiveCard key={id(i)} item={i} now={now} isNew={!seen.current.has(id(i))} onOpen={() => setOpen({ pair: i.pair })} />)}
          </div>
        )}
        {!brief && tab !== 'Expired' && rest.length > 0 && (
          <ul className="panel mt-4 divide-y divide-border overflow-hidden">
            {rest.map((i) => (
              <li key={i.pair}>
                <Link href={`/markets?pair=${i.pair}`} className="flex min-h-12 items-center gap-3 px-5 py-2.5 text-sm transition-colors hover:bg-accent">
                  <span className="w-20 shrink-0 font-semibold">{i.pair}</span>
                  {i.desk && <DecisionBadge decision={i.desk.decision} side={i.desk.side} />}
                  <span className="min-w-0 truncate text-slate-500">{i.desk?.reason ?? i.problem}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        {open && (
          <DialogContent className="max-h-[92dvh] overflow-y-auto sm:!max-w-5xl">
            <DialogTitle className="pr-10 text-[17px]">{open.old ? `${open.pair} ${open.old.timeframe}, expired signal` : `${open.pair} setup`}</DialogTitle>
            <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="flex h-[380px] min-w-0 lg:h-[520px] [&>section]:w-full">
                <PriceChart
                  pair={open.pair}
                  price={price}
                  startTf={open.old?.timeframe === '30m' ? '1h' : open.old?.timeframe ?? '15m'}
                  levels={open.old ? { entry: open.old.entryPrice, stopLoss: open.old.stopLoss, takeProfit1: open.old.takeProfit1, takeProfit2: open.old.takeProfit2 ?? open.old.takeProfit1 } : openItem?.desk?.levels ?? null}
                />
              </div>
              {open.old ? (
                <div className="space-y-4 text-sm leading-relaxed">
                  <DecisionBadge decision={open.old.signal as 'BUY' | 'SELL'} side={open.old.signal as 'BUY' | 'SELL'} size="lg" />
                  <p className="text-slate-500">Made {day(open.old.createdAt)}, valid until {clock(endOf(open.old))}. Do not enter it now. Ask for a new signal instead.</p>
                  <div>
                    <h3 className="text-[13px] font-semibold">Why</h3>
                    <p className="mt-1 text-slate-500">{open.old.reason}</p>
                  </div>
                  <div>
                    <h3 className="text-[13px] font-semibold">When the idea was wrong</h3>
                    <p className="mt-1 text-slate-500">At the stop, {open.old.stopLoss.toFixed(getPricePrecision(open.pair))}.</p>
                  </div>
                </div>
              ) : (
                <AnalystPanel item={openItem} />
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
