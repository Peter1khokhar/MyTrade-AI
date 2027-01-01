import Link from 'next/link';
import { Check } from 'lucide-react';
import PaidPlans from '@/components/pricing/paid-plans';
import { PAYMENTS_ENABLED } from '@/lib/payment/enabled';

export const metadata = { title: 'Plans' };

const INCLUDED = [
  'Up to 60 signals and 30 market analyses a day',
  'All 17 markets, on every timeframe',
  'Live market scanner and news warnings',
  'Paper trades with stop, targets and hold or exit advice',
  'Performance, learning and risk tools',
  'Telegram alerts',
];

export default function PricingPage() {
  if (PAYMENTS_ENABLED) return <PaidPlans />;
  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight">Plans</h1>
        <p className="mt-1 text-sm text-slate-500">Everything is free while the signals are being tested.</p>
      </div>
      <section className="panel p-5">
        <p className="flex items-baseline gap-2">
          <span className="font-mono text-3xl font-semibold">₹0</span>
          <span className="text-sm text-slate-500">during testing, no card needed</span>
        </p>
        <ul className="mt-5 space-y-2.5">
          {INCLUDED.map((t) => (
            <li key={t} className="flex gap-2.5 text-sm">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" /> {t}
            </li>
          ))}
        </ul>
        <p className="mt-5 border-t border-border pt-4 text-sm leading-relaxed text-slate-500">
          Paid plans may come once the results show that the signals really make a profit. You can follow that test on the{' '}
          <Link href="/performance" className="text-foreground underline">performance page</Link>.
        </p>
      </section>
    </div>
  );
}
