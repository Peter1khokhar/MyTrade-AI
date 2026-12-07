import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react';

/** Illustrative product preview — sample values, clearly labelled. */
function TicketPreview() {
  const rows = [
    { k: 'TP3', v: '2,694.80', p: '+1.42%', t: 'tp' },
    { k: 'TP2', v: '2,681.20', p: '+0.91%', t: 'tp' },
    { k: 'TP1', v: '2,668.40', p: '+0.43%', t: 'tp' },
    { k: 'Entry', v: '2,657.00', p: '', t: 'entry' },
    { k: 'Stop', v: '2,648.10', p: '−0.33%', t: 'sl' },
  ];
  const conf = [
    ['H4 bias', 1],
    ['H1 confirmation', 0.9],
    ['Order block', 0.8],
    ['Liquidity sweep', 1],
    ['Fair value gap', 0.6],
  ] as const;

  return (
    <div className="relative mx-auto w-full max-w-5xl">
      <div className="absolute -inset-x-10 -top-10 bottom-0 -z-10 rounded-[40px] bg-blue-600/15 blur-3xl dark:bg-blue-500/10" />
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/40">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <div className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-slate-200 dark:bg-slate-700" />
            <span className="size-2.5 rounded-full bg-slate-200 dark:bg-slate-700" />
            <span className="size-2.5 rounded-full bg-slate-200 dark:bg-slate-700" />
          </div>
          <span className="text-[11px] text-slate-400">Sample signal · illustrative</span>
        </div>
        <div className="grid text-left md:grid-cols-[1.1fr_1fr]">
          <div className="border-b border-slate-100 p-6 dark:border-slate-800 md:border-b-0 md:border-r">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-lg bg-green-500/15 text-green-600 dark:text-green-400">
                  <ArrowUpRight className="size-5" />
                </span>
                <div>
                  <p className="text-[11px] text-slate-500">XAUUSD · 15m · Liquidity sweep</p>
                  <p className="text-xl font-semibold text-green-600 dark:text-green-400">Long</p>
                </div>
              </div>
              <div className="text-right">
                <p className="eyebrow">Quality</p>
                <p className="font-mono text-xl font-semibold">8<span className="text-sm text-slate-400">/10</span></p>
              </div>
            </div>
            <div className="mt-5 space-y-1.5">
              {rows.map((r) => (
                <div key={r.k} className="flex items-center gap-3">
                  <span className="w-10 text-right text-[11px] text-slate-500">{r.k}</span>
                  <div
                    className={
                      'flex h-8 flex-1 items-center justify-between rounded-md border px-3 font-mono text-[12.5px] ' +
                      (r.t === 'tp'
                        ? 'border-green-500/25 bg-green-500/[0.07] text-green-700 dark:text-green-300'
                        : r.t === 'sl'
                        ? 'border-red-500/25 bg-red-500/[0.07] text-red-700 dark:text-red-300'
                        : 'border-blue-500/40 bg-blue-500/10 font-semibold text-blue-700 dark:text-blue-300')
                    }
                  >
                    <span>{r.v}</span>
                    <span className="text-[11px] opacity-70">{r.p}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="p-6">
            <p className="eyebrow mb-4">Confluence</p>
            <ul className="space-y-3">
              {conf.map(([k, v]) => (
                <li key={k} className="flex items-center gap-3">
                  <span className="w-28 text-xs text-slate-500">{k}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <span className={'block h-full rounded-full ' + (v >= 0.75 ? 'bg-green-500' : 'bg-amber-400')} style={{ width: `${v * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
            <p className="eyebrow mb-2 mt-6">AI reasoning</p>
            <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
              Sell-side liquidity below the Asian low was swept into an H1 bullish order block during the London killzone, followed by an M15
              break of structure…
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingHero() {
  return (
    <section id="product" className="relative overflow-hidden pt-32 lg:pt-40">
      <div className="absolute inset-0 -z-10 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
      <div className="mx-auto max-w-7xl px-5 text-center lg:px-8">
        <a
          href="#how"
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 shadow-sm transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
        >
          <span className="rounded-full bg-blue-600 px-1.5 py-px text-[10px] font-semibold text-white">New</span>
          Self-learning signals that adapt to your results
          <ArrowRight className="size-3" />
        </a>

        <h1 className="mx-auto mt-7 max-w-4xl text-[44px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-6xl lg:text-[76px]">
          Institutional analysis.
          <br />
          <span className="bg-gradient-to-b from-slate-500 to-slate-400 bg-clip-text text-transparent dark:from-slate-400 dark:to-slate-600">
            In seconds.
          </span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-500 sm:text-lg">
          MyTrade AI reads market structure across three timeframes, scores ICT/SMC confluence and gives you a complete trade plan — entry, stop
          and three targets — for Forex, Gold, Crypto and Indices.
        </p>

        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/register"
            className="inline-flex h-12 items-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition-colors hover:bg-blue-700"
          >
            Start free <ArrowRight className="size-4" />
          </Link>
          <Link
            href="/login"
            className="inline-flex h-12 items-center rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
          >
            Sign in
          </Link>
        </div>

        <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
          {['Free plan, no card required', 'Telegram alerts', 'Every signal auto-tracked'].map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <Check className="size-3.5 text-green-500" /> {t}
            </li>
          ))}
        </ul>

        <div className="mt-16 pb-8 lg:mt-20">
          <TicketPreview />
        </div>
      </div>
    </section>
  );
}
