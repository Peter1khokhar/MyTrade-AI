'use client';

import { useEffect, useState } from 'react';
import { Plus, Star, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { MarketCard } from '@/components/desk/market-cards';
import { Chip, Empty, Loading, Notice, PageHeader } from '@/components/ui/kit';


interface MarketTick {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
}

const POPULAR_PAIRS = [
  'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'NZDUSD', 'USDCAD',
  'XAUUSD', 'XAGUSD', 'USOIL', 'UKOIL', 'XCUUSD',
  'EURGBP', 'EURJPY', 'GBPJPY',
];

export default function WatchlistPage() {
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [ticks, setTicks] = useState<MarketTick[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newPair, setNewPair] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchWatchlist = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/watchlist');
      const data = await res.json();
      if (data.success) {
        setWatchlist(data.watchlist);
        setTicks(data.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchWatchlist();
    const interval = setInterval(fetchWatchlist, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleAdd = async (pair: string) => {
    setError('');
    setSuccess('');
    const upperPair = pair.toUpperCase().trim();

    if (!upperPair) return;

    try {
      const res = await fetch('/api/watchlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pair: upperPair }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.message);
        return;
      }

      setSuccess(data.message);
      setNewPair('');
      fetchWatchlist();

      setTimeout(() => setSuccess(''), 2000);
    } catch (err) {
      setError('Could not add');
    }
  };

  const handleRemove = async (pair: string) => {
    setError('');
    setSuccess('');

    try {
      const res = await fetch(`/api/watchlist?pair=${pair}`, {
        method: 'DELETE',
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.message);
        return;
      }

      setSuccess(data.message);
      fetchWatchlist();

      setTimeout(() => setSuccess(''), 2000);
    } catch (err) {
      setError('Could not remove');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Watchlist" text={`Track your favorite pairs (${watchlist.length}/20)`} />

      <section className="panel space-y-4 p-5" aria-label="Add a pair">
        <div className="flex gap-2">
          <Input
            placeholder="e.g. EURUSD"
            aria-label="Pair to add"
            value={newPair}
            onChange={(e) => setNewPair(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd(newPair)}
            className="h-11"
            maxLength={10}
          />
          <button type="button" onClick={() => handleAdd(newPair)} className="btn-primary h-11 shrink-0 px-5">
            <Plus className="size-4" /> Add
          </button>
        </div>
        <div>
          <p className="eyebrow mb-2">Popular pairs</p>
          <div className="flex flex-wrap gap-2">
            {POPULAR_PAIRS.filter((p) => !watchlist.includes(p)).map((pair) => (
              <Chip key={pair} onClick={() => handleAdd(pair)}><Plus className="size-3" aria-hidden /> {pair}</Chip>
            ))}
          </div>
        </div>
        {error && <Notice tone="bad">{error}</Notice>}
        {success && <Notice tone="good">{success}</Notice>}
      </section>

      {isLoading && watchlist.length === 0 && <Loading />}

      {!isLoading && watchlist.length === 0 && <Empty icon={Star} title="Your watchlist is empty" text="Add a pair above or pick one of the popular pairs." />}

      {watchlist.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-3">
          {watchlist.map((pair) => {
            const tick = ticks.find((t) => t.symbol === pair);
            return (
              <div key={pair} className="relative">
                {tick ? (
                  <MarketCard tick={tick} />
                ) : (
                  <div className="panel h-full p-4">
                    <p className="text-sm font-semibold">{pair}</p>
                    <p className="mt-3 text-sm text-muted-foreground">{isLoading ? 'Loading price…' : 'No price right now'}</p>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => handleRemove(pair)}
                  aria-label={`Remove ${pair} from the watchlist`}
                  className="absolute right-[60px] top-4 z-10 flex size-9 items-center justify-center rounded-full bg-secondary text-muted-foreground transition-colors hover:bg-short/15 hover:text-short"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
