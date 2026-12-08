'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, Loader2, Search, Sparkles, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { SignalResult } from '@/components/signals/signal-result';
import { useKillzone, sessionLabel } from '@/components/dashboard/session-status';

const PAIRS: Record<string, { symbol: string; name: string }[]> = {
  'Forex majors': [
    { symbol: 'EURUSD', name: 'Euro / US Dollar' },
    { symbol: 'GBPUSD', name: 'Pound / US Dollar' },
    { symbol: 'USDJPY', name: 'US Dollar / Yen' },
    { symbol: 'USDCHF', name: 'US Dollar / Franc' },
    { symbol: 'AUDUSD', name: 'Aussie / US Dollar' },
    { symbol: 'NZDUSD', name: 'Kiwi / US Dollar' },
    { symbol: 'USDCAD', name: 'US Dollar / Loonie' },
  ],
  Metals: [
    { symbol: 'XAUTUSD', name: 'Gold (Tether)' },
    { symbol: 'PAXGUSD', name: 'Gold (Pax)' },
    { symbol: 'XAGUSD', name: 'Silver' },
    { symbol: 'XCUUSD', name: 'Copper' },
  ],
  Crypto: [
    { symbol: 'BTCUSD', name: 'Bitcoin' },
    { symbol: 'ETHUSD', name: 'Ethereum' },
  ],
  Indices: [
    { symbol: 'NAS100', name: 'Nasdaq 100' },
    { symbol: 'US30', name: 'Dow Jones 30' },
  ],
  Energy: [
    { symbol: 'USOIL', name: 'WTI Crude' },
    { symbol: 'UKOIL', name: 'Brent Crude' },
  ],
};

const TIMEFRAMES = [
  { value: '15m', label: '15m', type: 'Scalp' },
  { value: '30m', label: '30m', type: 'Scalp' },
  { value: '1h', label: '1H', type: 'Intraday' },
  { value: '4h', label: '4H', type: 'Swing' },
  { value: '1d', label: '1D', type: 'Position' },
];

const STEPS = [
  'Fetching live price and candles',
  'Computing indicators on H4 · H1 · M15',
  'Mapping structure, order blocks and FVGs',
  'Scoring confluence with the AI model',
  'Building entry, stop and targets',
];

export default function SignalsPage() {
  const [pair, setPair] = useState('EURUSD');
  const [timeframe, setTimeframe] = useState('15m');
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [signal, setSignal] = useState<any>(null);
  const { info } = useKillzone();
  const resultRef = useRef<HTMLElement>(null);
  const pairName = useMemo(
    () => Object.values(PAIRS).flat().find((p) => p.symbol === pair)?.name ?? '',
    [pair]
  );

  useEffect(() => {
    if (!isLoading) return;
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 2200);
    return () => clearInterval(id);
  }, [isLoading]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PAIRS;
    const out: typeof PAIRS = {};
    for (const [g, list] of Object.entries(PAIRS)) {
      const hit = list.filter((p) => p.symbol.toLowerCase().includes(q) || p.name.toLowerCase().includes(q));
      if (hit.length) out[g] = hit;
    }
    return out;
  }, [query]);

  const handleGenerate = async () => {
    setStep(0);
    setIsLoading(true);
    setError('');
    setSignal(null);
    // Below the xl breakpoint the result sits under the form — bring it into view.
    if (window.matchMedia('(max-width: 1279px)').matches) {
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
    try {
      const res = await fetch('/api/signals/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pair, timeframe }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.message || 'Signal could not be generated.');
        toast.error(data.message || 'Signal could not be generated.');
        return;
      }
      setSignal(data.signal);
      const score = data.signal?.qualityScore ?? 0;
      if (data.signal?.signal === 'HOLD') toast.message(`No high-probability setup on ${pair} right now.`);
      else if (score >= 8) toast.success(`High-quality setup on ${pair}`);
      else if (score >= 5) toast.message(`Moderate setup on ${pair} — size down.`);
      else toast.warning(`Weak setup on ${pair} — consider waiting.`);
    } catch {
      setError('Network error — please try again.');
      toast.error('Network error — please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight lg:text-[28px]">Signal generator</h1>
          <p className="mt-1 text-sm text-slate-500">Multi-timeframe ICT/SMC analysis, scored for confluence and risk.</p>
        </div>
        {info && (
          <div
            className={cn(
              'inline-flex items-center gap-2 self-start rounded-lg border px-3 py-1.5 text-xs font-medium sm:self-auto',
              info.quality === 'PRIME'
                ? 'border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400'
                : info.quality === 'GOOD'
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
            )}
          >
            {sessionLabel(info.currentSession)} · {info.quality === 'AVOID' ? 'low-liquidity window' : `${info.quality.toLowerCase()} window`}
          </div>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
        {/* Config panel */}
        <section className="panel h-fit xl:sticky xl:top-24">
          {/* Action block — first thing on the page so the user never has to scroll to analyze */}
          <div className="border-b border-slate-100 p-5 dark:border-slate-800/70">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow">Selected</p>
                <p className="mt-1 truncate text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                  {pair}
                  <span className="ml-2 text-sm font-normal text-slate-500">{pairName}</span>
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-5 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-950" role="radiogroup" aria-label="Timeframe">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.value}
                  type="button"
                  role="radio"
                  aria-checked={timeframe === tf.value}
                  onClick={() => setTimeframe(tf.value)}
                  className={cn(
                    'rounded-md py-1.5 text-center transition-colors',
                    timeframe === tf.value
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  )}
                >
                  <span className="block text-[13px] font-semibold">{tf.label}</span>
                  <span className="block text-[10px] opacity-70">{tf.type}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={isLoading}
              className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-sm font-semibold text-white shadow-sm shadow-blue-600/25 transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isLoading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {isLoading ? 'Analyzing…' : `Analyze ${pair} · ${timeframe}`}
            </button>
            <p className="mt-2.5 text-center text-[11px] leading-relaxed text-slate-500">
              AI analysis, not financial advice. Always use a stop loss and risk ≤1–2% per trade.
            </p>
          </div>

          {/* Instrument picker */}
          <div className="p-5">
            <p className="eyebrow">Change instrument</p>
            <div className="relative mt-2.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search EURUSD, Gold, Bitcoin…"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:focus:border-blue-500"
              />
            </div>
            <div className="mt-4 max-h-[300px] space-y-4 overflow-y-auto pr-1">
              {Object.entries(filtered).map(([group, list]) => (
                <div key={group}>
                  <p className="mb-1.5 text-[11px] font-medium text-slate-500">{group}</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {list.map((p) => {
                      const active = p.symbol === pair;
                      return (
                        <button
                          key={p.symbol}
                          type="button"
                          onClick={() => setPair(p.symbol)}
                          aria-pressed={active}
                          className={cn(
                            'flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors',
                            active
                              ? 'border-blue-500 bg-blue-500/[0.07] ring-1 ring-blue-500'
                              : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-slate-700 dark:hover:bg-slate-800/40'
                          )}
                        >
                          <span className="min-w-0">
                            <span className="block text-[13px] font-semibold text-slate-900 dark:text-white">{p.symbol}</span>
                            <span className="block truncate text-[11px] text-slate-500">{p.name}</span>
                          </span>
                          {active && <Check className="size-3.5 shrink-0 text-blue-600 dark:text-blue-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {Object.keys(filtered).length === 0 && <p className="py-6 text-center text-sm text-slate-500">No instrument matches “{query}”.</p>}
            </div>
          </div>
        </section>

        {/* Result area */}
        <section ref={resultRef} className="min-w-0 scroll-mt-24">
          {isLoading ? (
            <div className="panel p-8">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-blue-500/10">
                  <Loader2 className="size-5 animate-spin text-blue-600 dark:text-blue-400" />
                </span>
                <div>
                  <p className="text-sm font-semibold">Analyzing {pair}</p>
                  <p className="text-xs text-slate-500">Usually takes 10–30 seconds</p>
                </div>
              </div>
              <ol className="mt-8 space-y-4">
                {STEPS.map((s, i) => (
                  <li key={s} className="flex items-center gap-3 text-sm">
                    <span
                      className={cn(
                        'flex size-5 items-center justify-center rounded-full border text-[10px] font-semibold',
                        i < step
                          ? 'border-green-500 bg-green-500 text-white'
                          : i === step
                          ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                          : 'border-slate-300 text-slate-400 dark:border-slate-700'
                      )}
                    >
                      {i < step ? <Check className="size-3" /> : i + 1}
                    </span>
                    <span className={cn(i <= step ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-600')}>{s}</span>
                    {i === step && <Loader2 className="size-3.5 animate-spin text-slate-400" />}
                  </li>
                ))}
              </ol>
            </div>
          ) : signal ? (
            <SignalResult signal={signal} />
          ) : error ? (
            <div className="panel flex min-h-[320px] flex-col items-center justify-center p-8 text-center">
              <span className="flex size-12 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10">
                <AlertCircle className="size-5 text-red-600 dark:text-red-400" />
              </span>
              <h2 className="mt-5 text-lg font-semibold">Analysis didn’t complete</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-500">{error}</p>
              <button
                type="button"
                onClick={handleGenerate}
                className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-medium transition-colors hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Sparkles className="size-4" /> Try again
              </button>
            </div>
          ) : (
            <div className="panel flex min-h-[420px] flex-col items-center justify-center bg-grid p-8 text-center">
              <span className="flex size-12 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <Zap className="size-5 text-blue-600 dark:text-blue-400" />
              </span>
              <h2 className="mt-5 text-lg font-semibold">Ready when you are</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-500">
                Choose an instrument and timeframe. You’ll get direction, entry, stop, three targets, a 10-point confluence breakdown and the risks
                the model sees.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
