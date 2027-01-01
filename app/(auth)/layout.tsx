import { Logo } from '@/components/brand/logo';

const POINTS = [
  { k: '17', v: 'markets to look at' },
  { k: '4', v: 'timeframes checked for a setup' },
  { k: '₹0', v: 'while the signals are being tested' },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(0,560px)]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden border-r border-slate-800 bg-slate-950 p-12 text-white lg:flex lg:flex-col">
        <div className="absolute inset-0 bg-grid opacity-40 [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)]" />
        <div className="relative">
          <Logo onDark />
        </div>
        <div className="relative mt-auto max-w-lg">
          <h2 className="text-4xl font-semibold leading-[1.1] tracking-tight text-white">
            Read the market with rules, not guesses.
          </h2>
          <p className="mt-5 text-[15px] leading-relaxed text-slate-400">
            MyTrade AI checks trend, structure, setup and entry, shows the plan with its stop and targets, and follows it on paper so you can see what
            it is really worth.
          </p>
          <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-800 pt-8">
            {POINTS.map((p) => (
              <div key={p.k}>
                <dt className="font-mono text-2xl font-semibold text-white">{p.k}</dt>
                <dd className="mt-1 text-xs leading-relaxed text-slate-500">{p.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </aside>

      {/* Form */}
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">{children}</div>
        <p className="text-center text-xs text-slate-500">© {new Date().getFullYear()} MyTrade AI · Trading involves risk.</p>
      </main>
    </div>
  );
}
