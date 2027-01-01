import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { getSettings } from '@/lib/app-settings';

export async function LandingFooter() {
  const { supportEmail, telegramUrl, twitterUrl } = await getSettings();
  const link = 'block text-slate-500 hover:text-foreground';
  return (
    <footer className="border-t border-slate-200 dark:border-border">
      <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-sm text-slate-500">Rule-based market analysis with AI explanations. Paper trades only.</p>
          </div>
          <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
            <div className="space-y-2.5">
              <p className="font-medium">Product</p>
              <a href="/#product" className="block text-slate-500 hover:text-slate-900 dark:hover:text-white">Overview</a>
              <a href="/#how" className="block text-slate-500 hover:text-slate-900 dark:hover:text-white">How it works</a>
              <a href="/#instruments" className="block text-slate-500 hover:text-slate-900 dark:hover:text-white">Markets</a>
            </div>
            <div className="space-y-2.5">
              <p className="font-medium">Account</p>
              <Link href="/login" className="block text-slate-500 hover:text-slate-900 dark:hover:text-white">Sign in</Link>
              <Link href="/register" className="block text-slate-500 hover:text-slate-900 dark:hover:text-white">Create account</Link>
            </div>
            <div className="space-y-2.5">
              <p className="font-medium">Legal</p>
              <Link href="/privacy" className={link}>Privacy</Link>
              <Link href="/terms" className={link}>Terms of use</Link>
              {supportEmail && <a href={`mailto:${supportEmail}`} className={link}>Contact</a>}
              {telegramUrl && <a href={telegramUrl} target="_blank" rel="noreferrer" className={link}>Telegram</a>}
              {twitterUrl && <a href={twitterUrl} target="_blank" rel="noreferrer" className={link}>X</a>}
            </div>
          </div>
        </div>
        <div className="mt-12 border-t border-slate-200 pt-6 text-xs leading-relaxed text-slate-500 dark:border-border">
          <p>
            Risk disclosure: trading foreign exchange, commodities, cryptocurrencies and indices on margin carries a high level of risk and may not be
            suitable for all investors. Signals are made by fixed rules and explained by AI, for learning only. They are not financial advice. Past performance is
            not indicative of future results.
          </p>
          <p className="mt-3">© {new Date().getFullYear()} MyTrade AI. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
