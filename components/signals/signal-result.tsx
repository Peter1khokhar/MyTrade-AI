'use client';

import { ArrowDownRight, ArrowUpRight, Clock, Copy, Minus, ShieldAlert, Sparkles, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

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
  const breakdown: Record<string, number> = signal.confluenceBreakdown || {};
  const breakdownEntries = Object.entries(breakdown).filter(([, v]) => typeof v === 'number');
  const confluenceTotal = breakdownEntries.reduce((a, [, v]) => a + v, 0);

  const copyTicket = () => {
    const text = [
      `${signal.pair} ${signal.timeframe} — ${dir}`,
      `Entry: ${fmt(entry)}`,
      `SL: ${fmt(sl)}`,
      ...tps.map((t, i) => (t !== null ? `TP${i + 1}: ${fmt(t)}` : '')).filter(Boolean),
      `Confidence: ${signal.confidence}% · Quality ${quality}/10`,
    ].join('\n');
    navigator.clipboard.writeText(text).then(() => toast.success('Trade ticket copied'));
  };

  // Ladder: highest price on top
  const levels = [
    ...tps.map((v, i) => ({ key: `TP${i + 1}`, v, kind: 'tp' as const })),
    { key: 'Entry', v: entry, kind: 'entry' as const },
    { key: 'Stop', v: sl, kind: 'sl' as const },
  ]
    .filter((l) => l.v !== null)
    .sort((a, b) => (b.v as number) - (a.v as number));

  const qualityLabel = quality >= 8 ? 'Strong' : quality >= 6 ? 'Good' : quality >= 4 ? 'Weak' : 'Reject';
  const qualityTone = quality >= 8 ? 'text-green-600 dark:text-green-400' : quality >= 5 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400';

  return (
    <div className="space-y-4">
      {/* Header */}
      <section className="panel overflow-hidden">
        <div
          className={cn(
            'relative flex flex-wrap items-center justify-between gap-6 border-b border-slate-100 p-6 dark:border-slate-800/70',
            isHold ? '' : isBuy ? 'bg-gradient-to-r from-green-500/[0.08] to-transparent' : 'bg-gradient-to-r from-red-500/[0.08] to-transparent'
          )}
        >
          <div className="flex items-center gap-4">
            <span
              className={cn(
                'flex size-12 items-center justify-center rounded-xl',
                isHold ? 'bg-slate-500/10 text-slate-500' : isBuy ? 'bg-green-500/15 text-green-600 dark:text-green-400' : 'bg-red-500/15 text-red-600 dark:text-red-400'
              )}
            >
              {isHold ? <Minus className="size-6" /> : isBuy ? <ArrowUpRight className="size-6" /> : <ArrowDownRight className="size-6" />}
            </span>
            <div>
              <p className="text-xs font-medium text-slate-500">
                {signal.pair} · {signal.timeframe} · {signal.strategy || 'ICT / SMC'}
              </p>
              <p
                className={cn(
                  'text-3xl font-semibold tracking-tight',
                  isHold ? 'text-slate-700 dark:text-slate-300' : isBuy ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                )}
              >
                {isHold ? 'No trade' : isBuy ? 'Long' : 'Short'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-8">
            <div>
              <p className="eyebrow">Confidence</p>
              <p className="mt-1 font-mono text-2xl font-semibold">{signal.confidence}%</p>
            </div>
            <div>
              <p className="eyebrow">Quality</p>
              <p className={cn('mt-1 font-mono text-2xl font-semibold', qualityTone)}>
                {quality}
                <span className="text-sm text-slate-400">/10</span>
              </p>
            </div>
            <div className="hidden sm:block">
              <p className="eyebrow">Grade</p>
              <p className={cn('mt-1 text-lg font-semibold', qualityTone)}>{qualityLabel}</p>
            </div>
          </div>
        </div>

        {isHold && (
          <div className="p-6">
            <p className="text-sm font-medium text-slate-900 dark:text-white">No trade — and that’s the right call.</p>
            <p className="mt-1 text-sm text-slate-500">
              {signal.holdReason || 'The setup did not meet the minimum quality bar.'}
              {signal.modelSignal && signal.modelSignal !== 'HOLD' && ` The model leaned ${signal.modelSignal === 'BUY' ? 'long' : 'short'}, but the setup was filtered out.`}
            </p>
            <p className="mt-3 text-xs text-slate-500">Check again later, or try a higher timeframe where structure is clearer.</p>
          </div>
        )}

        {!isHold && (
          <div className="grid gap-0 lg:grid-cols-2">
            {/* Levels table */}
            <div className="border-b border-slate-100 p-6 dark:border-slate-800/70 lg:border-b-0 lg:border-r">
              <div className="mb-3 flex items-center justify-between">
                <p className="eyebrow">Trade ticket</p>
                <button
                  type="button"
                  onClick={copyTicket}
                  className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <Copy className="size-3.5" /> Copy
                </button>
              </div>
              <dl className="divide-y divide-slate-100 dark:divide-slate-800/70">
                <Row label="Entry" value={fmt(entry)} />
                <Row label="Stop loss" value={fmt(sl)} sub={pct(sl) !== null ? `${pct(sl)!.toFixed(2)}%` : undefined} tone="short" />
                {tps.map((t, i) =>
                  t !== null ? (
                    <Row
                      key={i}
                      label={`Target ${i + 1}`}
                      value={fmt(t)}
                      sub={rr(t) !== null ? `${rr(t)!.toFixed(1)}R` : undefined}
                      tone="long"
                    />
                  ) : null
                )}
              </dl>
              {signal.bestTimeToEnter && (
                <div className="mt-4 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-400">
                  <Clock className="mt-0.5 size-3.5 shrink-0" />
                  <span>{signal.bestTimeToEnter}</span>
                </div>
              )}
            </div>

            {/* Price ladder */}
            <div className="p-6">
              <p className="eyebrow mb-3">Price map</p>
              <div className="relative space-y-1.5">
                {levels.map((l) => (
                  <div key={l.key} className="flex items-center gap-3">
                    <span className="w-12 text-right text-[11px] font-medium text-slate-500">{l.key}</span>
                    <div
                      className={cn(
                        'flex h-9 flex-1 items-center justify-between rounded-md border px-3 font-mono text-[13px]',
                        l.kind === 'tp' && 'border-green-500/25 bg-green-500/[0.07] text-green-700 dark:text-green-300',
                        l.kind === 'sl' && 'border-red-500/25 bg-red-500/[0.07] text-red-700 dark:text-red-300',
                        l.kind === 'entry' && 'border-blue-500/40 bg-blue-500/10 font-semibold text-blue-700 dark:text-blue-300'
                      )}
                    >
                      <span>{fmt(l.v)}</span>
                      {l.kind !== 'entry' && pct(l.v) !== null && (
                        <span className="text-[11px] opacity-70">
                          {pct(l.v)! >= 0 ? '+' : ''}
                          {pct(l.v)!.toFixed(2)}%
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Confluence */}
        {breakdownEntries.length > 0 && (
          <section className="panel p-6">
            <div className="mb-4 flex items-baseline justify-between">
              <p className="eyebrow">Confluence</p>
              <p className="font-mono text-sm font-semibold">
                {confluenceTotal.toFixed(1)}
                <span className="text-slate-400">/{breakdownEntries.length}</span>
              </p>
            </div>
            <ul className="space-y-2.5">
              {breakdownEntries.map(([k, v]) => (
                <li key={k} className="flex items-center gap-3">
                  <span className="w-36 shrink-0 truncate text-xs text-slate-600 dark:text-slate-400">{CONFLUENCE_LABELS[k] ?? k}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <span
                      className={cn('block h-full rounded-full', v >= 0.75 ? 'bg-green-500' : v >= 0.4 ? 'bg-amber-400' : 'bg-red-500')}
                      style={{ width: `${Math.max(4, Math.min(1, v) * 100)}%` }}
                    />
                  </span>
                  <span className="w-8 text-right font-mono text-xs text-slate-500">{v.toFixed(1)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Reasoning + risks */}
        <section className="panel p-6">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="size-4 text-blue-600 dark:text-blue-400" />
            <p className="eyebrow">AI reasoning</p>
          </div>
          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{signal.reason}</p>

          {signal.warnings?.length > 0 && (
            <div className="mt-5">
              <div className="mb-2 flex items-center gap-2">
                <TriangleAlert className="size-4 text-amber-500" />
                <p className="eyebrow">Risks the model flagged</p>
              </div>
              <ul className="space-y-1.5">
                {signal.warnings.map((w: string, i: number) => (
                  <li key={i} className="flex gap-2 text-sm text-slate-600 dark:text-slate-400">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-amber-500" />
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {signal.largeMove?.possible && (
            <p className="mt-5 rounded-lg border border-blue-500/20 bg-blue-500/[0.06] p-3 text-xs text-blue-800 dark:text-blue-300">
              Extended move possible{signal.largeMove.pips ? ` (~${signal.largeMove.pips} pips)` : ''}. {signal.largeMove.reason}
            </p>
          )}
        </section>
      </div>

      <p className="flex items-start gap-2 px-1 text-[11px] leading-relaxed text-slate-500">
        <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
        AI-generated analysis for education, not financial advice. Markets carry risk of loss; size positions so a stop-out costs ≤1–2% of your account.
      </p>
    </div>
  );
}

function Row({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'long' | 'short' }) {
  return (
    <div className="flex items-center justify-between py-2.5">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="flex items-center gap-3">
        {sub && (
          <span
            className={cn(
              'font-mono text-[11px]',
              tone === 'long' && 'text-green-600 dark:text-green-400',
              tone === 'short' && 'text-red-600 dark:text-red-400'
            )}
          >
            {sub}
          </span>
        )}
        <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">{value}</span>
      </dd>
    </div>
  );
}
