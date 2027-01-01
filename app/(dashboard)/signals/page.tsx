'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, ChevronDown, Loader2, Moon, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { SignalCards } from '@/components/desk/signal-cards';
import { SignalResult } from '@/components/signals/signal-result';
import { useKillzone, sessionLabel } from '@/components/dashboard/session-status';

const PAIRS: Record<string, { symbol: string; name: string }[]> = {
  Forex: [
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
  const [closed, setClosed] = useState('');
  const [signal, setSignal] = useState<any>(null);
  const { info } = useKillzone();
  /** On a phone the picker folds away once a signal is asked for, so the result gets the whole screen */
  const [picking, setPicking] = useState(true);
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
    setClosed('');
    setSignal(null);
    setPicking(false);
    window.scrollTo({ top: 0 });
    try {
      const res = await fetch('/api/signals/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pair, timeframe }),
      });
      const data = await res.json();
      if (data.closed) {
        setClosed(data.message);
        return;
      }
      if (!data.success) {
        setError(data.message || 'Signal could not be generated.');
        toast.error(data.message || 'Signal could not be generated.');
        return;
      }
      setSignal(data.signal);
      const score = data.signal?.qualityScore ?? 0;
      if (data.signal?.signal === 'HOLD') toast.message(`No clear direction on ${pair} right now.`);
      else if (data.signal?.setup === 'SUGGESTION')
        toast.message(`${pair} leans ${data.signal.signal === 'BUY' ? 'up' : 'down'}. Suggestion only, keep it small.`);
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
    <div className="space-y-8">
      {/* Picker, button and result share one screen; only the setups list sits below it */}
      <div className="flex flex-col gap-3 md:h-[calc(100dvh-11.625rem)] md:min-h-[500px] lg:h-[calc(100dvh-7.125rem)]">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight lg:text-2xl">Signal generator</h1>
          <div className="flex items-center gap-3 text-xs font-medium">
            {info && (
              <span
                className={cn(
                  'hidden sm:inline',
                  info.quality === 'PRIME' ? 'text-long' : info.quality === 'GOOD' ? 'text-warning' : 'text-slate-500'
                )}
              >
                {sessionLabel(info.currentSession)}
                {info.quality !== 'AVOID' && `, ${info.quality.toLowerCase()} window`}
              </span>
            )}
            <a href="#live-setups" className="inline-flex min-h-9 items-center gap-1 text-slate-500 transition-colors hover:text-foreground">
              Live setups <ChevronDown className="size-3.5" />
            </a>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[320px_minmax(0,1fr)] lg:grid-cols-[356px_minmax(0,1fr)] lg:gap-4 xl:grid-cols-[392px_minmax(0,1fr)]">
          {/* Phone only: what was asked, and the way back to the picker */}
          {!picking && (
            <div className="panel flex items-center justify-between gap-3 px-4 py-2 md:hidden">
              <p className="truncate text-sm font-semibold">
                {pair} <span className="font-normal text-slate-500">{timeframe}, {pairName}</span>
              </p>
              <button
                type="button"
                onClick={() => setPicking(true)}
                disabled={isLoading}
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-[10px] border border-border px-3 text-sm font-medium disabled:opacity-50"
              >
                <SlidersHorizontal className="size-4" /> Change
              </button>
            </div>
          )}

          {/* 1. Market  2. Timeframe  3. Analyze */}
          <section aria-label="Signal options" className={cn('panel min-h-0 flex-col gap-3 p-4', picking ? 'flex' : 'hidden md:flex')}>
            <div className="flex shrink-0 items-center gap-3">
              <h2 className="shrink-0 text-sm font-semibold">Choose a pair</h2>
              <div className="relative ml-auto w-full max-w-44 max-sm:hidden">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search"
                  aria-label="Search pairs"
                  className="h-8 w-full rounded-lg border border-border bg-transparent pl-8 pr-2 text-sm outline-none placeholder:text-slate-500 focus:border-ring"
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto">
              {Object.entries(filtered).map(([group, list]) => (
                <div key={group} className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-2">
                  <p className="flex h-11 items-center text-xs text-slate-500 md:h-[34px]">{group}</p>
                  <div className="grid grid-cols-4 gap-1.5 md:max-lg:grid-cols-3">
                    {list.map((p) => {
                      const active = p.symbol === pair;
                      return (
                        <button
                          key={p.symbol}
                          type="button"
                          onClick={() => setPair(p.symbol)}
                          aria-pressed={active}
                          title={p.name}
                          className={cn(
                            'h-11 rounded-lg border text-[11.5px] font-semibold tracking-tight transition-colors md:h-[34px] xl:text-xs',
                            active ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-foreground hover:bg-secondary'
                          )}
                        >
                          {p.symbol}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {Object.keys(filtered).length === 0 && <p className="py-6 text-center text-sm text-slate-500">No pair matches “{query}”.</p>}
            </div>

            <div className="shrink-0">
              <h2 className="mb-2 text-sm font-semibold">Timeframe</h2>
              <div className="grid grid-cols-5 gap-1 rounded-[10px] bg-secondary p-1" role="radiogroup" aria-label="Timeframe">
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf.value}
                    type="button"
                    role="radio"
                    aria-checked={timeframe === tf.value}
                    onClick={() => setTimeframe(tf.value)}
                    className={cn(
                      'min-h-10 rounded-[7px] text-center transition-colors',
                      timeframe === tf.value ? 'bg-background text-foreground shadow-sm' : 'text-slate-500 hover:text-foreground'
                    )}
                  >
                    <span className="block text-[13px] font-semibold leading-4">{tf.label}</span>
                    <span className="block text-[10.5px] leading-3">{tf.type}</span>
                  </button>
                ))}
              </div>
              <button type="button" onClick={handleGenerate} disabled={isLoading} className="btn-primary mt-3 h-12 w-full !text-[15px]">
                {isLoading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                {isLoading ? `Analyzing ${pair}` : `Analyze ${pair} on ${timeframe}`}
              </button>
              <p className="mt-2 text-center text-[11px] text-slate-500">Not financial advice. Always use a stop loss.</p>
            </div>
          </section>

          {/* Result: same screen, same height */}
          <section aria-label="Signal" aria-live="polite" className={cn('min-h-0 min-w-0', picking && 'max-md:hidden')}>
            {isLoading ? (
              <div className="panel flex h-full flex-col justify-center p-6 lg:p-10">
                <p className="text-lg font-semibold">Reading {pair}</p>
                <p className="mt-1 text-sm text-slate-500">Usually takes 10 to 30 seconds</p>
                <ol className="mt-6 space-y-3.5">
                  {STEPS.map((s, i) => (
                    <li key={s} className="flex items-center gap-3 text-sm">
                      <span
                        className={cn(
                          'flex size-5 shrink-0 items-center justify-center rounded-full',
                          i < step ? 'bg-primary text-primary-foreground' : i === step ? 'text-primary' : 'border border-border'
                        )}
                      >
                        {i < step ? <Check className="size-3" strokeWidth={3} /> : i === step ? <Loader2 className="size-4 animate-spin" /> : null}
                      </span>
                      <span className={i <= step ? 'text-foreground' : 'text-slate-500'}>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : signal ? (
              <SignalResult signal={signal} />
            ) : closed ? (
              <div className="panel flex h-full min-h-72 flex-col items-center justify-center p-8 text-center">
                <Moon className="size-7 text-warning" />
                <h2 className="mt-4 text-lg font-semibold">Market closed</h2>
                <p className="mt-1.5 max-w-md text-sm text-slate-500">{closed}</p>
                <p className="mt-3 max-w-md text-sm text-slate-500">BTCUSD and ETHUSD trade every day, weekends and holidays too.</p>
              </div>
            ) : error ? (
              <div className="panel flex h-full min-h-72 flex-col items-center justify-center p-8 text-center">
                <AlertCircle className="size-7 text-short" />
                <h2 className="mt-4 text-lg font-semibold">Analysis didn’t complete</h2>
                <p className="mt-1.5 max-w-md text-sm text-slate-500">{error}</p>
                <button type="button" onClick={handleGenerate} className="mt-5 inline-flex h-11 items-center gap-2 rounded-[10px] border border-border px-4 text-sm font-medium hover:bg-secondary">
                  <Sparkles className="size-4" /> Try again
                </button>
              </div>
            ) : (
              <div className="panel flex h-full flex-col items-center justify-center p-8 text-center">
                <h2 className="text-lg font-semibold">Your signal will show here</h2>
                <p className="mt-1.5 max-w-sm text-sm text-slate-500">
                  Direction, entry, stop, three targets, how past trades like it went, and the risks.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>

      <div id="live-setups" className="scroll-mt-20">
        <SignalCards />
      </div>
    </div>
  );
}
