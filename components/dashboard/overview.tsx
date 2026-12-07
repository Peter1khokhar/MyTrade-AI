'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, ArrowDownRight, Activity, Target, Layers, Gauge, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MarketTicker } from './market-ticker';
import { useKillzone, sessionLabel } from './session-status';

interface TradeStats { total: number; active: number; closed: number; wins: number; losses: number; totalR?: number; avgR?: number | null }
interface Trade {
  _id: string; pair: string; direction: 'BUY' | 'SELL'; timeframe: string; entryPrice: number;
  status: string; exitReason?: string; pipsResult?: number; confidence?: number; createdAt: string;
}
interface Signal {
  _id: string; pair: string; timeframe: string; signal: 'BUY' | 'SELL' | 'HOLD'; confidence: number;
  qualityScore?: number; entryPrice: number; createdAt: string;
}

function timeAgo(iso: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function StatTile({ label, value, hint, icon: Icon, tone }: {
  label: string; value: string; hint?: string; icon: typeof Activity; tone?: 'long' | 'short' | 'neutral';
}) {
  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between">
        <p className="eyebrow">{label}</p>
        <Icon className="size-4 text-slate-400" strokeWidth={1.9} />
      </div>
      <p
        className={cn(
          'mt-3 font-mono text-[28px] font-semibold leading-none tracking-tight text-slate-900 dark:text-white',
          tone === 'long' && 'text-green-600 dark:text-green-400',
          tone === 'short' && 'text-red-600 dark:text-red-400'
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-2 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function DirectionPill({ dir }: { dir: string }) {
  const long = dir === 'BUY';
  const hold = dir === 'HOLD';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tracking-wide',
        hold ? 'bg-slate-500/10 text-slate-500' : long ? 'bg-green-500/10 text-green-600 dark:text-green-400' : 'bg-red-500/10 text-red-600 dark:text-red-400'
      )}
    >
      {!hold && (long ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />)}
      {hold ? 'NO TRADE' : long ? 'LONG' : 'SHORT'}
    </span>
  );
}

function OutcomeBadge({ t }: { t: Trade }) {
  if (t.status === 'ACTIVE') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
        <span className="size-1.5 rounded-full bg-blue-500 animate-pulse-dot" /> Live
      </span>
    );
  }
  const win = t.exitReason?.startsWith('TP');
  const loss = t.exitReason === 'SL_HIT';
  return (
    <span className={cn('text-xs font-medium', win ? 'text-green-600 dark:text-green-400' : loss ? 'text-red-600 dark:text-red-400' : 'text-slate-500')}>
      {t.exitReason ? t.exitReason.replace('_HIT', '').replace('_', ' ') : 'Closed'}
    </span>
  );
}

function SkeletonRows({ n = 4 }: { n?: number }) {
  return (
    <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3.5">
          <div className="h-3.5 w-20 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          <div className="h-3.5 w-12 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
          <div className="ml-auto h-3.5 w-16 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}

export function DashboardOverview({ firstName }: { firstName: string }) {
  const [stats, setStats] = useState<TradeStats | null>(null);
  const [trades, setTrades] = useState<Trade[] | null>(null);
  const [signals, setSignals] = useState<Signal[] | null>(null);
  const { info } = useKillzone();

  useEffect(() => {
    fetch('/api/trades?limit=6')
      .then((r) => r.json())
      .then((d) => {
        if (d.success) { setStats(d.stats); setTrades(d.trades); } else setTrades([]);
      })
      .catch(() => setTrades([]));
    fetch('/api/signals?limit=6')
      .then((r) => r.json())
      .then((d) => setSignals(d.success ? d.signals : []))
      .catch(() => setSignals([]));
  }, []);

  const decided = stats ? stats.wins + stats.losses : 0;
  const winRate = stats && decided > 0 ? Math.round((stats.wins / decided) * 100) : null;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-slate-500">{greeting}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight lg:text-[28px]">{firstName}, here’s your desk.</h1>
        </div>
        <Link
          href="/signals"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white shadow-sm shadow-blue-600/20 transition-colors hover:bg-blue-700"
        >
          <Zap className="size-4" /> Generate signal
        </Link>
      </div>

      <MarketTicker />

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatTile
          label="Win rate"
          value={winRate === null ? '—' : `${winRate}%`}
          hint={decided > 0 ? `${stats!.wins}W · ${stats!.losses}L from ${decided} decided` : 'Needs closed trades'}
          icon={Target}
          tone={winRate === null ? 'neutral' : winRate >= 50 ? 'long' : 'short'}
        />
        <StatTile label="Live trades" value={stats ? String(stats.active) : '—'} hint="Being monitored" icon={Activity} />
        <StatTile
          label="Net result"
          value={stats?.avgR == null ? '—' : `${stats.totalR! >= 0 ? '+' : ''}${stats.totalR}R`}
          hint={stats?.avgR == null ? `${stats?.total ?? 0} tracked` : `${stats.avgR >= 0 ? '+' : ''}${stats.avgR}R avg · ${stats.closed} closed`}
          icon={Layers}
          tone={stats?.avgR == null ? 'neutral' : stats.totalR! >= 0 ? 'long' : 'short'}
        />
        <StatTile
          label="Session"
          value={info?.quality ?? '—'}
          hint={sessionLabel(info?.currentSession)}
          icon={Gauge}
          tone={info?.quality === 'PRIME' ? 'long' : info?.quality === 'AVOID' ? 'short' : 'neutral'}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        {/* Recent signals */}
        <section className="panel overflow-hidden xl:col-span-3">
          <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800/70">
            <div>
              <h2 className="text-sm font-semibold">Recent signals</h2>
              <p className="text-xs text-slate-500">Latest AI setups you generated</p>
            </div>
            <Link href="/history" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white">
              View all <ArrowRight className="size-3.5" />
            </Link>
          </header>
          {signals === null ? (
            <SkeletonRows />
          ) : signals.length === 0 ? (
            <EmptyState
              title="No signals yet"
              body="Pick an instrument and timeframe — the AI will run a multi-timeframe ICT/SMC read and score the setup."
              cta={{ href: '/signals', label: 'Generate your first signal' }}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-2.5 font-medium">Instrument</th>
                    <th className="px-3 py-2.5 font-medium">Side</th>
                    <th className="px-3 py-2.5 text-right font-medium">Entry</th>
                    <th className="px-3 py-2.5 text-right font-medium">Conf.</th>
                    <th className="px-3 py-2.5 text-right font-medium">Quality</th>
                    <th className="px-5 py-2.5 text-right font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {signals.map((s) => (
                    <tr key={s._id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-3">
                        <span className="font-medium text-slate-900 dark:text-white">{s.pair}</span>
                        <span className="ml-2 text-xs text-slate-500">{s.timeframe}</span>
                      </td>
                      <td className="px-3 py-3"><DirectionPill dir={s.signal} /></td>
                      <td className="px-3 py-3 text-right font-mono text-slate-700 dark:text-slate-300">{s.entryPrice ?? '—'}</td>
                      <td className="px-3 py-3 text-right font-mono text-slate-700 dark:text-slate-300">{s.confidence}%</td>
                      <td className="px-3 py-3 text-right"><QualityMeter score={s.qualityScore ?? 0} /></td>
                      <td className="px-5 py-3 text-right text-xs text-slate-500">{timeAgo(s.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Trades */}
        <section className="panel overflow-hidden xl:col-span-2">
          <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800/70">
            <div>
              <h2 className="text-sm font-semibold">Tracked trades</h2>
              <p className="text-xs text-slate-500">Outcomes feed the AI learning loop</p>
            </div>
            <Link href="/history" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white">
              Journal <ArrowRight className="size-3.5" />
            </Link>
          </header>
          {trades === null ? (
            <SkeletonRows />
          ) : trades.length === 0 ? (
            <EmptyState title="Nothing tracked yet" body="Every BUY/SELL signal is tracked automatically until TP, SL or timeout." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {trades.map((t) => (
                <li key={t._id} className="flex items-center gap-3 px-5 py-3">
                  <DirectionPill dir={t.direction} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{t.pair}</p>
                    <p className="font-mono text-xs text-slate-500">@ {t.entryPrice} · {t.timeframe}</p>
                  </div>
                  <div className="ml-auto text-right">
                    <OutcomeBadge t={t} />
                    <p className="text-[11px] text-slate-500">{timeAgo(t.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export function QualityMeter({ score }: { score: number }) {
  const tone = score >= 8 ? 'bg-green-500' : score >= 5 ? 'bg-amber-400' : 'bg-red-500';
  return (
    <span className="inline-flex items-center gap-2" title={`Quality ${score}/10`}>
      <span className="flex gap-[2px]">
        {Array.from({ length: 10 }).map((_, i) => (
          <span key={i} className={cn('h-3 w-[3px] rounded-full', i < score ? tone : 'bg-slate-200 dark:bg-slate-700')} />
        ))}
      </span>
      <span className="font-mono text-xs text-slate-600 dark:text-slate-400">{score}</span>
    </span>
  );
}

function EmptyState({ title, body, cta }: { title: string; body: string; cta?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="flex size-11 items-center justify-center rounded-xl border border-dashed border-slate-300 text-slate-400 dark:border-slate-700">
        <Zap className="size-5" />
      </div>
      <p className="mt-4 text-sm font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{body}</p>
      {cta && (
        <Link href={cta.href} className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400">
          {cta.label} <ArrowRight className="size-4" />
        </Link>
      )}
    </div>
  );
}
