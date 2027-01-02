'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Bot, List } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useDesk } from '@/lib/context/desk-context';
import { cn } from '@/lib/utils';
import { AnalystPanel } from './analyst-panel';
import { DecisionBadge } from './decision-badge';
import { PriceChart } from './price-chart';
import { useDeskItem } from './use-desk-item';
import { WatchlistPanel } from './watchlist-panel';

/** Live markets: watchlist, chart and AI analysis for the same market. On small screens the two side panels are drawers. */
export function MarketDesk() {
  const { items, ticks } = useDesk();
  const router = useRouter();
  const wanted = useSearchParams().get('pair')?.toUpperCase();
  const [drawer, setDrawer] = useState<'list' | 'ai' | null>(null);

  const known = ticks.length === 0 || ticks.some((t) => t.symbol === wanted);
  const pair = wanted && known ? wanted : items?.[0]?.pair ?? 'EURUSD';
  const item = useDeskItem(pair);
  const live = ticks.find((t) => t.symbol === pair);
  const choose = (p: string) => {
    setDrawer(null);
    router.replace(`/markets?pair=${p}`, { scroll: false });
  };
  const opener = 'inline-flex h-11 min-w-0 flex-auto items-center justify-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-3 text-sm font-medium transition-colors hover:bg-accent';

  return (
    <div className="flex flex-col gap-3 lg:h-[calc(100dvh-7.125rem)] lg:min-h-[540px]">
      <div className="flex shrink-0 gap-2 min-[1360px]:hidden">
        <button type="button" onClick={() => setDrawer('list')} className={cn(opener, 'lg:max-w-60')}>
          <List className="size-4 text-slate-500" /> {pair}
          <span className="text-xs font-normal text-slate-500 max-sm:hidden">change</span>
        </button>
        <button type="button" onClick={() => setDrawer('ai')} className={cn(opener, 'lg:hidden')}>
          <Bot className="size-4 text-slate-500" /> AI<span className="-ml-1 max-sm:hidden">analysis</span>
          {item?.desk && <DecisionBadge decision={item.desk.decision} side={item.desk.side} />}
        </button>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 lg:max-[1359px]:grid-cols-[minmax(0,1fr)_320px] min-[1360px]:grid-cols-[216px_minmax(0,1fr)_320px]">
        <div className="hidden min-h-0 min-[1360px]:flex [&>section]:w-full">
          <WatchlistPanel selected={pair} onSelect={choose} />
        </div>
        <div className="flex min-h-0 min-w-0 max-lg:h-[calc(100dvh-14.5rem)] max-lg:min-h-[420px] [&>section]:w-full">
          <PriceChart pair={pair} price={live?.price ?? item?.price ?? null} levels={item?.desk?.levels ?? null} />
        </div>
        <div className="hidden min-h-0 overflow-y-auto lg:block">
          <AnalystPanel key={pair} item={item} />
        </div>
      </div>

      <Sheet open={drawer !== null} onOpenChange={(o) => !o && setDrawer(null)}>
        <SheetContent side={drawer === 'list' ? 'left' : 'right'} className="!w-[min(92vw,380px)] gap-0 overflow-y-auto !bg-background pt-12">
          <SheetTitle className="absolute left-4 top-4 text-sm">{drawer === 'list' ? 'Choose a market' : `AI analysis of ${pair}`}</SheetTitle>
          <div className="min-h-0 flex-1 p-3">
            {drawer === 'list' ? <WatchlistPanel selected={pair} onSelect={choose} /> : <AnalystPanel key={pair} item={item} />}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
