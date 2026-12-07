import { BrainCircuit, Clock3, Layers3, LineChart, Send, ShieldCheck } from 'lucide-react';

const FEATURES = [
  {
    icon: Layers3,
    title: 'Multi-timeframe structure',
    body: 'H4 bias, H1 confirmation and M15 entry — break of structure, CHoCH, order blocks, FVGs and liquidity pools detected algorithmically.',
  },
  {
    icon: BrainCircuit,
    title: 'AI confluence scoring',
    body: 'Ten independent factors are scored and combined into a 0–10 quality grade, so you know when a setup is strong — and when to wait.',
  },
  {
    icon: Clock3,
    title: 'Killzone aware',
    body: 'Signals know whether London, New York or the overlap is active and penalise setups formed in low-liquidity hours.',
  },
  {
    icon: ShieldCheck,
    title: 'Risk built in',
    body: 'Volatility-based stops and three scaled targets with reward-to-risk shown on every ticket.',
  },
  {
    icon: LineChart,
    title: 'Automatic trade tracking',
    body: 'Every signal is monitored until a target, the stop or a timeout — a real, auditable track record.',
  },
  {
    icon: Send,
    title: 'Telegram alerts',
    body: 'Get new setups and trade updates pushed to your phone the moment they happen.',
  },
];

export function LandingFeatures() {
  return (
    <section className="py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="max-w-2xl">
          <p className="eyebrow">Product</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Everything a disciplined trader needs. Nothing they don’t.</h2>
        </div>
        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 dark:border-slate-800 dark:bg-slate-800 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="bg-[var(--background)] p-8 transition-colors hover:bg-white dark:hover:bg-slate-900">
              <f.icon className="size-5 text-blue-600 dark:text-blue-400" strokeWidth={1.8} />
              <h3 className="mt-5 text-base font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">{f.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
