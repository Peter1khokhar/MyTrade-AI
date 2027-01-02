'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, Crosshair, History as HistoryIcon, Loader2, Rocket, Scale, Target, Trash2, TrendingDown, TrendingUp, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import { Chip, Empty, Loading, PageHeader, SideTag, Stat } from '@/components/ui/kit';


interface Signal {
  _id: string;
  pair: string;
  timeframe: string;
  signal: 'BUY' | 'SELL' | 'HOLD';
  confidence: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number;
  riskReward: string;
  strategy: string;
  reason: string;
  createdAt: string;
  largeMove?: {
    possible: boolean;
    pips: number;
  };
}

const PAIRS = [
  'All', 'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD',
  'NZDUSD', 'USDCAD', 'XAUTUSD', 'PAXGUSD', 'XAGUSD', 'USOIL',
];
const SIGNAL_TYPES = ['All', 'BUY', 'SELL', 'HOLD'];

export default function HistoryPage() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [pairFilter, setPairFilter] = useState('All');
  const [signalFilter, setSignalFilter] = useState('All');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchSignals = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (pairFilter !== 'All') params.append('pair', pairFilter);
      if (signalFilter !== 'All') params.append('signal', signalFilter);

      const res = await fetch(`/api/signals?${params.toString()}`);
      const data = await res.json();

      if (data.success) {
        setSignals(data.signals);
        setTotal(data.total);
      }
    } catch (error) {
      console.error('Failed to fetch signals:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSignals();
  }, [pairFilter, signalFilter]);

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this signal?')) return;

    setDeletingId(id);
    try {
      const res = await fetch(`/api/signals?id=${id}`, { method: 'DELETE' });
      const data = await res.json();

      if (data.success) {
        setSignals(signals.filter((s) => s._id !== id));
        setTotal(total - 1);
        toast.success('Signal deleted');
      }
    } catch (error) {
      console.error('Delete failed:', error);
      toast.error('Delete failed');
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Signal history" text={`All your generated signals (${total} total)`} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Stat label="Total signals" value={total} icon={Target} />
        <Stat label="BUY signals" value={signals.filter((s) => s.signal === 'BUY').length} icon={TrendingUp} tone="long" />
        <Stat label="SELL signals" value={signals.filter((s) => s.signal === 'SELL').length} icon={TrendingDown} tone="short" />
        <Stat label="High confidence" value={signals.filter((s) => s.confidence >= 75).length} icon={Trophy} />
      </div>

      <section className="panel space-y-4 p-5" aria-label="Filters">
        <div>
          <p className="eyebrow mb-2">Pair</p>
          <div className="flex flex-wrap gap-2">
            {PAIRS.map((p) => (
              <Chip key={p} active={pairFilter === p} onClick={() => setPairFilter(p)}>{p}</Chip>
            ))}
          </div>
        </div>
        <div>
          <p className="eyebrow mb-2">Signal type</p>
          <div className="flex flex-wrap gap-2">
            {SIGNAL_TYPES.map((s) => (
              <Chip key={s} active={signalFilter === s} onClick={() => setSignalFilter(s)}>{s}</Chip>
            ))}
          </div>
        </div>
      </section>

      {isLoading && <Loading />}

      {!isLoading && signals.length === 0 && (
        <Empty
          icon={HistoryIcon}
          title="No signals here"
          text="Signals you ask for are kept here. Change the filters or make a new one."
          action={<Link href="/signals" className="btn-primary h-11 px-5">Generate signal</Link>}
        />
      )}

      {!isLoading && signals.length > 0 && (
        <ul className="space-y-3">
          {signals.map((signal) => (
            <li key={signal._id} className="panel p-4 transition-colors hover:border-primary/40 lg:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-semibold">{signal.pair}</span>
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs text-muted-foreground">{signal.timeframe}</span>
                <SideTag side={signal.signal} />
                <span className="text-xs text-muted-foreground">{signal.confidence}% confidence</span>
                {signal.largeMove?.possible && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                    <Rocket className="size-3.5" aria-hidden /> {signal.largeMove.pips} pips
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(signal._id)}
                  disabled={deletingId === signal._id}
                  aria-label={`Delete the ${signal.pair} signal`}
                  className="ml-auto flex size-10 items-center justify-center rounded-full bg-secondary text-muted-foreground transition-colors hover:bg-short/15 hover:text-short lg:size-9"
                >
                  {deletingId === signal._id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                </button>
              </div>

              <dl className="mt-3 grid grid-cols-3 gap-3 border-y border-border py-3">
                {(
                  [
                    ['Entry', signal.entryPrice, 'text-primary'],
                    ['Stop', signal.stopLoss, 'text-short'],
                    ['Target 1', signal.takeProfit1, 'text-long'],
                  ] as const
                ).map(([label, value, tone]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className={`truncate font-mono text-sm font-semibold ${tone}`}>{value}</dd>
                  </div>
                ))}
              </dl>

              <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{signal.reason}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><Calendar className="size-3.5" aria-hidden /> {formatDate(signal.createdAt)}</span>
                <span className="flex items-center gap-1.5"><Crosshair className="size-3.5" aria-hidden /> {signal.strategy}</span>
                <span className="flex items-center gap-1.5"><Scale className="size-3.5" aria-hidden /> {signal.riskReward}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
