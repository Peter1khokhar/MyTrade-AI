const GROUPS = [
  { name: 'Forex majors', items: ['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'NZDUSD', 'USDCAD'] },
  { name: 'Metals', items: ['XAUUSD', 'XAGUSD', 'XCUUSD'] },
  { name: 'Crypto', items: ['BTCUSD', 'ETHUSD'] },
  { name: 'Indices', items: ['NAS100', 'US30'] },
  { name: 'Energy', items: ['USOIL', 'UKOIL'] },
];

export function LandingInstruments() {
  return (
    <section id="instruments" className="py-24 lg:py-32">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-[1fr_1.4fr] lg:px-8">
        <div>
          <p className="eyebrow">Markets</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">One engine. Every major market.</h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-500">
            Asset-specific rules adjust stops and session filters — crypto trades 24/7, indices respect the New York open, metals get wider
            volatility bands.
          </p>
        </div>
        <div className="space-y-6">
          {GROUPS.map((g) => (
            <div key={g.name} className="flex flex-col gap-3 border-b border-slate-200 pb-6 last:border-0 dark:border-slate-800 sm:flex-row sm:items-center">
              <p className="w-32 shrink-0 text-sm font-medium">{g.name}</p>
              <div className="flex flex-wrap gap-2">
                {g.items.map((i) => (
                  <span
                    key={i}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                  >
                    {i}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
