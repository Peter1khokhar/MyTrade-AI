const STEPS = [
  {
    n: '01',
    title: 'Pick a market',
    body: 'Choose from 17 instruments and a timeframe from 15-minute scalps to daily positions.',
  },
  {
    n: '02',
    title: 'The engine reads structure',
    body: 'Live candles on three timeframes are turned into indicators, swing structure, order blocks, FVGs and liquidity maps.',
  },
  {
    n: '03',
    title: 'AI grades the setup',
    body: 'The model scores ten confluence factors, flags the risks it sees and returns a full trade plan — or tells you to wait.',
  },
  {
    n: '04',
    title: 'Results train the model',
    body: 'Every trade is tracked to its outcome. Your wins and losses feed back into future analysis.',
  },
];

export function LandingStats() {
  return (
    <section id="how" className="border-y border-slate-200 bg-white py-24 dark:border-slate-800 dark:bg-slate-950 lg:py-32">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="max-w-2xl">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">From chart to trade plan in four steps.</h2>
        </div>
        <ol className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {STEPS.map((s) => (
            <li key={s.n} className="relative border-t border-slate-200 pt-6 dark:border-slate-800">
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
