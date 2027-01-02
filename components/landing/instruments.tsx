const GROUPS = [
  { name: 'Forex majors', items: ['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'NZDUSD', 'USDCAD'] },
  { name: 'Metals', items: ['XAUTUSD', 'PAXGUSD', 'XAGUSD', 'XCUUSD'] },
  { name: 'Crypto', items: ['BTCUSD', 'ETHUSD'] },
  { name: 'Indices', items: ['NAS100', 'US30'] },
  { name: 'Energy', items: ['USOIL', 'UKOIL'] },
];

export function LandingInstruments() {
  return (
    <section id="instruments" className="py-24 lg:py-32">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-[1fr_1.4fr] lg:px-8">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">17 markets</h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-500">
            Stops and trading hours are set per market. In our past tests forex lost money, so its signals are marked as practice.
          </p>
        </div>
        <div className="panel space-y-5 p-6 lg:p-8">
          {GROUPS.map((g) => (
            <div key={g.name} className="flex flex-col gap-3 border-b border-slate-200 pb-5 last:border-0 last:pb-0 dark:border-border sm:flex-row sm:items-center">
              <p className="w-32 shrink-0 text-sm font-medium">{g.name}</p>
              <div className="flex flex-wrap gap-2">
                {g.items.map((i) => (
                  <span
                    key={i}
                    className="rounded-full border border-border bg-secondary/60 px-3.5 py-1.5 text-xs font-medium"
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
