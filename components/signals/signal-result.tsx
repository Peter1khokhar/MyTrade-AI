'use client';

import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Clock, Copy, Minus, ShieldAlert, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { PracticeTag } from '@/components/desk/practice-tag';

interface SignalResultProps {
  signal: any;
}

const CONFLUENCE_LABELS: Record<string, string> = {
  killzone: 'Session / killzone',
  htfBias: 'H4 bias',
  midTFConfirm: 'H1 confirmation',
  entryTFSetup: 'M15 entry setup',
  orderBlock: 'Order block',
  fvg: 'Fair value gap',
  liquidity: 'Liquidity sweep',
  volume: 'Volume',
  trendAlign: 'Trend alignment',
  vwap: 'VWAP side',
};

function num(v: unknown): number | null {
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
}

function decimalsFor(price: number) {
  if (price >= 1000) return 2;
  if (price >= 100) return 3;
  if (price >= 10) return 4;
  return 5;
}

export function SignalResult({ signal }: SignalResultProps) {
  const [tab, setTab] = useState('why');
  const dir: 'BUY' | 'SELL' | 'HOLD' = signal.signal;
  const isBuy = dir === 'BUY';
  const isHold = dir === 'HOLD';
  const entry = num(signal.entryPrice);
  const sl = num(signal.stopLoss);
  const tps = [signal.takeProfit1, signal.takeProfit2, signal.takeProfit3].map(num);
  const d = entry ? decimalsFor(entry) : 5;
  const fmt = (v: number | null) => (v === null ? '—' : v.toFixed(d));
  const pct = (v: number | null) => (v === null || !entry ? null : ((v - entry) / entry) * 100);
  const risk = entry !== null && sl !== null ? Math.abs(entry - sl) : null;
  const rr = (tp: number | null) => (tp === null || !risk ? null : Math.abs(tp - entry!) / risk);
  const quality = signal.qualityScore ?? 0;
  const isSuggestion = signal.setup === 'SUGGESTION';
  const lean: { up: number; down: number } | undefined = signal.lean;
  const market: { state: string; adx: number; strategy: string | null; seen: string; past: { avgR: number; won?: number; trades?: number } | null; skipped: string[] } | null =
    signal.market ?? null;
  /** On the 15m chart the four-timeframe rules are used, and their past figure is trades won */
  const deskSetup = signal.timeframe === '15m' && !!market?.seen;
  const breakdown: Record<string, number> = signal.confluenceBreakdown || {};
  const breakdownEntries = Object.entries(breakdown).filter(([, v]) => typeof v === 'number');
  const confluenceTotal = breakdownEntries.reduce((a, [, v]) => a + v, 0);

  const copyTicket = () => {
    const text = [
      `${signal.pair} ${signal.timeframe} — ${dir}`,
      `Entry: ${fmt(entry)}`,
      `SL: ${fmt(sl)}`,
      ...tps.map((t, i) => (t !== null ? `TP${i + 1}: ${fmt(t)}` : '')).filter(Boolean),
      signal.size ? `Risk: ${signal.size.riskPct}% of account` : '',
      `${deskSetup ? 'Won in past testing' : lean ? 'Past chance' : 'Confidence'}: ${signal.confidence}% · Quality ${quality}/10`,
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard.writeText(text).then(() => toast.success('Trade ticket copied'));
  };

  /** Stop on the left, last target on the right, whichever way the trade goes */
  const far = tps.filter((t): t is number => t !== null).at(-1) ?? null;
  const at = (v: number) => (sl === null || far === null || far === sl ? 0 : Math.max(0, Math.min(100, ((v - sl) / (far - sl)) * 100)));

  const qualityLabel = quality >= 8 ? 'Strong' : quality >= 6 ? 'Good' : quality >= 4 || isSuggestion ? 'Weak' : 'Reject';
  const qualityTone = quality >= 8 ? 'text-green-600 dark:text-green-400' : quality >= 5 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400';

  const score = (
    <p>
      The up and down score counts how many signs on the chart point each way.{' '}
      {isHold
        ? 'It is not a win chance.'
        : signal.chanceMeasured && deskSetup
          ? `In past testing, ${signal.confidence} out of 100 trades with this setup ended in profit.`
          : signal.chanceMeasured
            ? `${market?.seen ? 'After setups like this one' : 'When charts leaned this way'} in the past, price was further ${isBuy ? 'up' : 'down'} 10 candles later ${signal.confidence} times out of 100.`
            : 'There is too little past data on this timeframe to give a real chance.'}
    </p>
  );
  const risks: string[] = [...(signal.blocked ?? []), ...(signal.warnings ?? [])];

  const tabs = [
    {
      key: 'why',
      label: 'Why',
      body: (
        <div className="space-y-3">
          {signal.reason && <p className="text-foreground">{signal.reason}</p>}
          {market && (
            <p>
              <span className="font-medium text-foreground">
                Market now: {market.state}.{market.strategy && ` Strategy: ${market.strategy}.`}
              </span>{' '}
              {market.seen && `${market.seen[0].toUpperCase()}${market.seen.slice(1)}. `}
              {market.past
                ? `Past result on this timeframe: ${market.past.avgR > 0 ? '+' : ''}${market.past.avgR.toFixed(2)}R a trade on average${
                    market.past.trades ? `, ${market.past.won}% of ${market.past.trades.toLocaleString('en-US')} trades in profit` : ''
                  } (1R is the amount you risk).`
                : market.strategy
                  ? 'There is too little past data on this timeframe to show a result.'
                  : ''}
            </p>
          )}
          {lean && score}
          {market && market.skipped.length > 0 && <p>Also on the chart but not used, because it kept losing in past testing: {market.skipped.join(', ')}.</p>}
          {signal.lesson && <p>{signal.lesson}</p>}
          {signal.largeMove?.possible && (
            <p>
              Extended move possible{signal.largeMove.pips ? ` (~${signal.largeMove.pips} pips)` : ''}. {signal.largeMove.reason}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'risks',
      label: risks.length ? `Risks (${risks.length})` : 'Risks',
      body: risks.length ? (
        <ul className="space-y-2">
          {risks.map((w, i) => (
            <li key={i} className="flex gap-2.5">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" /> {w}
            </li>
          ))}
          <li>For education, not financial advice.</li>
        </ul>
      ) : (
        <p>No extra risk was flagged. Any trade can still hit its stop.</p>
      ),
    },
    ...(!isHold && (signal.size || signal.bestTimeToEnter)
      ? [
          {
            key: 'size',
            label: 'Size and timing',
            body: (
              <div className="space-y-3">
                {signal.size && (
                  <p>
                    <span className="font-medium text-foreground">Risk up to {signal.size.riskPct}% of your account.</span> For every $1,000 that is about{' '}
                    {signal.size.unitsPer1000.toLocaleString('en-US', { maximumFractionDigits: 6 })} {signal.size.unitName}, losing $
                    {(signal.size.riskPct * 10).toFixed(2)} if the stop is hit.
                  </p>
                )}
                {signal.bestTimeToEnter && (
                  <p className="flex items-start gap-2">
                    <Clock className="mt-0.5 size-4 shrink-0" /> {signal.bestTimeToEnter}
                  </p>
                )}
              </div>
            ),
          },
        ]
      : []),
    ...(breakdownEntries.length
      ? [
          {
            key: 'checks',
            label: `Checks ${confluenceTotal.toFixed(1)}/${breakdownEntries.length}`,
            body: (
              <ul className="grid gap-x-8 gap-y-2 @lg:grid-cols-2">
                {breakdownEntries.map(([k, v]) => (
                  <li key={k} className="flex items-center gap-3 text-xs">
                    <span className="w-32 shrink-0 truncate">{CONFLUENCE_LABELS[k] ?? k}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                      <span
                        className={cn('block h-full rounded-full', v >= 0.75 ? 'bg-long' : v >= 0.4 ? 'bg-warning' : 'bg-short')}
                        style={{ width: `${Math.max(4, Math.min(1, v) * 100)}%` }}
                      />
                    </span>
                    <span className="w-6 text-right font-mono">{v.toFixed(1)}</span>
                  </li>
                ))}
              </ul>
            ),
          },
        ]
      : []),
  ];
  const open = tabs.find((t) => t.key === tab) ?? tabs[0];

  return (
    <div className="panel glow-edge @container flex h-full animate-arrive flex-col overflow-hidden">
      {/* Direction */}
      <div
        className={cn(
          'flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 @2xl:px-6 @2xl:py-4',
          isHold ? 'bg-slate-500/10' : isBuy ? 'bg-green-500/15' : 'bg-red-500/15'
        )}
      >
        <div className="flex items-center gap-3">
          {isHold ? <Minus className="size-8 text-slate-500" /> : isBuy ? <ArrowUpRight className="size-9 text-long" /> : <ArrowDownRight className="size-9 text-short" />}
          <div>
            <p className={cn('text-3xl font-bold leading-none tracking-tight', isHold ? 'text-foreground' : isBuy ? 'text-long' : 'text-short')}>
              {isHold ? 'No trade' : dir}
            </p>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
              {signal.pair} {signal.timeframe}, {isSuggestion ? 'suggestion, not a confirmed setup' : signal.strategy || 'ICT / SMC'}
              {signal.expiresAt && (
                <span className="block">
                  Valid until {new Date(signal.expiresAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </p>
          </div>
        </div>
        <dl className="flex items-center gap-5 @lg:text-right">
          <div>
            <dt className="text-[11px] text-slate-500">{deskSetup ? 'Won in past' : lean ? 'Past chance' : 'Confidence'}</dt>
            <dd className="font-mono text-xl font-semibold">{lean && (isHold || !signal.chanceMeasured) ? '—' : `${signal.confidence}%`}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-500">Quality</dt>
            <dd className={cn('font-mono text-xl font-semibold', qualityTone)}>
              {quality}/10 <span className="font-sans text-xs">{qualityLabel}</span>
            </dd>
          </div>
        </dl>
      </div>

      {signal.practice && (
        <p className="flex shrink-0 items-center gap-2 border-t border-border px-4 py-2 text-xs @2xl:px-6">
          <PracticeTag /> <span className="text-slate-500">No proof of profit for this kind of signal in our past tests. Use paper only.</span>
        </p>
      )}

      {signal.blocked?.length > 0 && (
        <p className="flex shrink-0 items-start gap-2 border-t border-border px-4 py-2 text-xs @2xl:px-6">
          <ShieldAlert className="mt-px size-4 shrink-0 text-short" />
          <span>
            <span className="font-semibold">Not tracked on paper, your risk rules stopped it.</span> {signal.blocked[0]}
          </span>
        </p>
      )}

      {isHold ? (
        <p className="shrink-0 border-t border-border px-4 py-3 text-sm @2xl:px-6">
          {signal.holdReason || 'The setup did not meet the minimum quality bar.'}
          {signal.modelSignal && signal.modelSignal !== 'HOLD' && ` The model leaned ${signal.modelSignal === 'BUY' ? 'long' : 'short'}, but the setup was filtered out.`}{' '}
          <span className="text-slate-500">Check again later, or try a higher timeframe.</span>
        </p>
      ) : (
        <div className="shrink-0 border-t border-border px-4 py-3 @2xl:px-6 @2xl:py-4">
          <dl className="grid grid-cols-3 gap-x-3 gap-y-2 @lg:grid-cols-5">
            <Level label="Entry" value={fmt(entry)} sub="" />
            <Level label="Stop loss" value={fmt(sl)} sub={pct(sl) !== null ? `${pct(sl)!.toFixed(2)}%` : ''} tone="text-short" />
            {tps.map((t, i) => t !== null && <Level key={i} label={`Target ${i + 1}`} value={fmt(t)} sub={`${rr(t) !== null ? `${rr(t)!.toFixed(1)}R` : ''}${pct(t) !== null ? `  ${pct(t)! >= 0 ? '+' : ''}${pct(t)!.toFixed(2)}%` : ''}`} tone="text-long" />)}
          </dl>
          {entry !== null && sl !== null && far !== null && (
            <div className="mt-3" role="img" aria-label="Distance from stop to entry to targets">
              <div className="relative h-2">
                <span className="absolute inset-y-0 left-0 rounded-l-full bg-red-500/60" style={{ width: `${at(entry)}%` }} />
                <span className="absolute inset-y-0 right-0 rounded-r-full bg-green-500/60" style={{ left: `${at(entry)}%` }} />
                {[entry, ...tps].map((v, i) => v !== null && (
                  <span key={i} className={cn('absolute -inset-y-1 w-[3px] -translate-x-1/2 rounded-full', i ? 'bg-long' : 'bg-foreground')} style={{ left: `${at(v)}%` }} />
                ))}
              </div>
              <div className="relative mt-1.5 h-3.5 text-[10.5px] text-slate-500">
                <span className="absolute left-0">Stop</span>
                <span className="absolute -translate-x-1/2" style={{ left: `${at(entry)}%` }}>Entry</span>
                <span className="absolute right-0">Target {tps.filter((t) => t !== null).length}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {lean && (
        <div className="flex shrink-0 items-center gap-3 border-t border-border px-4 py-2.5 font-mono text-xs font-semibold @2xl:px-6">
          <span className="text-long">Up {lean.up}</span>
          <span className="flex h-1.5 flex-1 gap-0.5 overflow-hidden rounded-full">
            <span className="bg-long" style={{ width: `${lean.up}%` }} />
            <span className="flex-1 bg-short" />
          </span>
          <span className="text-short">Down {lean.down}</span>
        </div>
      )}

      {/* Everything else, one tab at a time */}
      <div className="flex shrink-0 items-center gap-1 border-y border-border px-2 @2xl:px-4">
        <div role="tablist" aria-label="Signal details" className="flex min-w-0 flex-1 overflow-x-auto scrollbar-hide">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={open.key === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'h-11 shrink-0 whitespace-nowrap border-b-2 px-2.5 text-[13px] font-medium transition-colors md:h-10',
                open.key === t.key ? 'border-primary text-foreground' : 'border-transparent text-slate-500 hover:text-foreground'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        {!isHold && (
          <button type="button" onClick={copyTicket} aria-label="Copy trade ticket" title="Copy trade ticket" className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:text-foreground md:size-9">
            <Copy className="size-4" />
          </button>
        )}
      </div>
      <div role="tabpanel" aria-label={open.label} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto px-4 py-3 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400 @2xl:px-6">
        {open.body}
      </div>
    </div>
  );
}

function Level({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-slate-500">{label}</dt>
      <dd className={cn('font-mono text-[15px] font-semibold', tone)}>{value}</dd>
      <dd className="truncate whitespace-pre text-[11px] text-slate-500">{sub}</dd>
    </div>
  );
}
