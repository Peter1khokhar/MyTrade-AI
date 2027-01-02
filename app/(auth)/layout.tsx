import { Logo } from '@/components/brand/logo';

const POINTS = [
  { k: '17', v: 'markets to look at' },
  { k: '4', v: 'timeframes checked for a setup' },
  { k: '₹0', v: 'while the signals are being tested' },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="relative hidden flex-col p-12 lg:flex xl:p-16">
        <Logo />
        <div className="my-auto max-w-lg">
          <h2 className="text-4xl font-semibold leading-[1.15] xl:text-5xl">Read the market with rules, not guesses.</h2>
          <p className="mt-5 text-[15px] leading-relaxed text-muted-foreground">
            MyTrade AI checks trend, structure, setup and entry, shows the plan with its stop and targets, and follows it on paper so you can see what
            it is really worth.
          </p>
          <dl className="mt-10 grid grid-cols-3 gap-3">
            {POINTS.map((p) => (
              <div key={p.k} className="panel p-4">
                <dt className="text-2xl font-semibold text-primary">{p.k}</dt>
                <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">{p.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </aside>

      {/* Form */}
      <main className="flex flex-col px-4 py-8 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center py-10">{children}</div>
        <p className="text-center text-xs text-muted-foreground">© {new Date().getFullYear()} MyTrade AI · Trading involves risk.</p>
      </main>
    </div>
  );
}
