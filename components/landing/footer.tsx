import Link from 'next/link';
import { Logo } from '@/components/brand/logo';

export function LandingFooter() {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800">
      <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-sm text-slate-500">AI-assisted market analysis for Forex, Metals, Crypto and Indices.</p>
          </div>
          <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
            <div className="space-y-2.5">
              <p className="font-medium">Product</p>
              <a href="#product" className="block text-slate-500 hover:text-slate-900 dark:hover:text-white">Overview</a>
              <a href="#how" className="block text-slate-500 hover:text-slate-900 dark:hover:text-white">How it works</a>
              <a href="#instruments" className="block text-slate-500 hover:text-slate-900 dark:hover:text-white">Markets</a>
            </div>
            <div className="space-y-2.5">
              <p className="font-medium">Account</p>
              <Link href="/login" className="block text-slate-500 hover:text-slate-900 dark:hover:text-white">Sign in</Link>
              <Link href="/register" className="block text-slate-500 hover:text-slate-900 dark:hover:text-white">Create account</Link>
              <Link href="/pricing" className="block text-slate-500 hover:text-slate-900 dark:hover:text-white">Plans</Link>
            </div>
          </div>
        </div>
        <div className="mt-12 border-t border-slate-200 pt-6 text-xs leading-relaxed text-slate-500 dark:border-slate-800">
          <p>
            Risk disclosure: trading foreign exchange, commodities, cryptocurrencies and indices on margin carries a high level of risk and may not be
            suitable for all investors. Signals are AI-generated analysis for educational purposes and are not financial advice. Past performance is
            not indicative of future results.
          </p>
          <p className="mt-3">© {new Date().getFullYear()} MyTrade AI. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
