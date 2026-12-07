import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export function LandingCTA() {
  return (
    <section id="pricing" className="px-5 pb-24 lg:px-8 lg:pb-32">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-slate-950 px-6 py-20 text-center text-white sm:px-12">
        <div className="absolute inset-0 bg-grid opacity-30 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
        <div className="absolute left-1/2 top-0 size-[480px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-600/30 blur-[120px]" />
        <div className="relative">
          <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-5xl">Stop guessing. Start with a plan.</h2>
          <p className="mx-auto mt-4 max-w-lg text-slate-400">
            Start on the free plan. Upgrade when you want unlimited signals, the auto-scanner and Telegram alerts.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register" className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-slate-950 hover:bg-slate-200">
              Create free account <ArrowRight className="size-4" />
            </Link>
            <Link href="/pricing" className="inline-flex h-12 items-center rounded-xl border border-white/15 px-6 text-sm font-semibold text-white hover:bg-white/5">
              See plans
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
