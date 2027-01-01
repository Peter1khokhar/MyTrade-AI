import { BrainCircuit, Clock3, Layers3, LineChart, Send, ShieldCheck } from 'lucide-react';

const FEATURES = [
  {
    icon: Layers3,
    title: 'Multi-timeframe structure',
    body: 'The 4-hour trend, 1-hour structure, 15-minute setup and 5-minute entry are checked by fixed rules, the same way every time.',
  },
  {
    icon: BrainCircuit,
    title: 'A setup score you can open',
    body: 'See which conditions are met and which are missing. The score counts conditions. It is not a chance of winning.',
  },
  {
    icon: Clock3,
    title: 'Session and news aware',
    body: 'Quiet hours count against a setup, and no new paper trade is opened within 30 minutes of high-impact news.',
  },
  {
    icon: ShieldCheck,
    title: 'Risk built in',
    body: 'Your own limits for risk per trade, daily loss and open trades. When a limit is reached, nothing new is opened.',
  },
  {
    icon: LineChart,
    title: 'Honest results',
    body: 'The app takes every confirmed setup on paper and shows the full result, losses included.',
  },
  {
    icon: Send,
    title: 'Telegram alerts',
    body: 'Connect Telegram to hear about confirmed setups and closed paper trades.',
  },
];

export function LandingFeatures() {
  return (
    <section className="py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">What the app does for you</h2>
        </div>
        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 dark:border-border dark:bg-slate-800 sm:grid-cols-2 lg:grid-cols-3">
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
