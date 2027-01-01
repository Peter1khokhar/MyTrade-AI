const STEPS = [
  {
    n: '01',
    title: 'Pick a market',
    body: 'Choose from 17 instruments and a timeframe from 15-minute scalps to daily positions.',
  },
  {
    n: '02',
    title: 'The engine reads structure',
    body: 'Live candles are turned into trend, swing structure, order blocks, gaps and key levels.',
  },
  {
    n: '03',
    title: 'Rules decide, AI explains',
    body: 'Fixed rules find the setup and its stop and targets, or tell you to wait. Gemini reviews it and explains the risks.',
  },
  {
    n: '04',
    title: 'Results change the next signal',
    body: 'After losses in a row on the same market, the next signal needs a higher score and a smaller size.',
  },
];

export function LandingStats() {
  return (
    <section id="how" className="border-y border-slate-200 bg-white py-24 dark:border-border dark:bg-slate-950 lg:py-32">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">From chart to trade plan in four steps.</h2>
        </div>
        <ol className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {STEPS.map((s) => (
            <li key={s.n} className="relative border-t border-slate-200 pt-6 dark:border-border">
              <span className="absolute -top-px left-0 h-px w-12 bg-blue-500" />
              <span className="font-mono text-xs text-slate-400">{s.n}</span>
              <h3 className="mt-3 text-base font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
