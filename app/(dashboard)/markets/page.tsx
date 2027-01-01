import { Suspense } from 'react';
import { MarketDesk } from '@/components/desk/market-desk';

export const metadata = { title: 'Live markets' };

export default function MarketsPage() {
  return (
    <Suspense>
      <h1 className="sr-only">Live markets</h1>
      <MarketDesk />
    </Suspense>
  );
}
