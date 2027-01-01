'use client';

import { useEffect, useState } from 'react';
import { CircleCheck, Loader2, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { useDesk } from '@/lib/context/desk-context';
import { getPricePrecision } from '@/lib/market/instruments';
import { contractSize, lotSize } from '@/lib/trades/lots';
import type { RiskSettings, RiskState } from '@/lib/trades/risk';
import { cn } from '@/lib/utils';

const input =
  'mt-1.5 h-11 w-full rounded-[10px] border border-border bg-[var(--background)] px-3 font-mono text-sm outline-none focus:border-blue-500';

const FIELDS: { key: keyof RiskSettings; label: string; hint: string; step: string }[] = [
  { key: 'balance', label: 'Account balance (USD)', hint: 'Used only to work out trade size', step: '1' },
  { key: 'riskPct', label: 'Risk per trade (%)', hint: 'Suggested: 0.25 to 0.5', step: '0.05' },
  { key: 'dailyLossPct', label: 'Daily loss limit (%)', hint: 'No new trades after this loss', step: '0.1' },
  { key: 'maxOpen', label: 'Open trades at most', hint: 'Suggested: 2', step: '1' },
  { key: 'pauseAfterLosses', label: 'Pause after losses in a row', hint: 'Until the next day (UTC)', step: '1' },
];

function Settings({ risk }: { risk: RiskState }) {
  const { setRisk } = useDesk();
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map((f) => [f.key, String(risk.settings[f.key] || '')])) as Record<keyof RiskSettings, string>);
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = Object.fromEntries(FIELDS.map((f) => [f.key, Number(form[f.key] || 0)]));
      const res = await fetch('/api/risk', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await res.json();
      if (!d.success) return toast.error(d.message);
      setRisk(d.risk);
      toast.success('Risk rules saved');
    } catch {
      toast.error('Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="panel p-5">
      <h2 className="text-sm font-semibold">Your rules</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <label key={f.key} className="text-sm font-medium">
            {f.label}
            <input type="number" inputMode="decimal" min="0" step={f.step} value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} className={input} />
            <span className="mt-1 block text-xs font-normal text-slate-500">{f.hint}</span>
          </label>
        ))}
      </div>
      <button type="submit" disabled={saving} className="btn-primary mt-5 h-11 px-5">
        {saving && <Loader2 className="size-4 animate-spin" />} Save rules
      </button>
    </form>
  );
}

function Status({ risk }: { risk: RiskState }) {
  const { settings: s } = risk;
  const used = Math.min(100, Math.max(0, (-risk.todayPct / s.dailyLossPct) * 100));
  const row = 'flex items-center justify-between py-2.5 text-sm';
  return (
    <section className="panel p-5">
      <h2 className="text-sm font-semibold">Right now</h2>
      <p className={cn('mt-4 flex gap-2 rounded-[10px] border p-3 text-sm', risk.canTrade ? 'border-green-500/30 bg-green-500/10' : 'border-red-500/30 bg-red-500/10')}>
        {risk.canTrade ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-long" /> : <ShieldAlert className="mt-0.5 size-4 shrink-0 text-short" />}
        <span>{risk.canTrade ? 'Your rules allow a new trade.' : risk.reasons.join(' ')}</span>
      </p>
      <dl className="mt-3 divide-y divide-border">
        <div className={row}>
          <dt className="text-slate-500">Result today</dt>
          <dd className={cn('font-mono font-semibold', risk.todayPct > 0 ? 'text-long' : risk.todayPct < 0 && 'text-short')}>
            {risk.todayPct > 0 ? '+' : ''}
            {risk.todayPct}%
          </dd>
        </div>
        <div className="py-2.5">
          <div className="flex justify-between text-sm">
            <dt className="text-slate-500">Daily loss limit used</dt>
            <dd className="font-mono font-semibold">{Math.round(used)}%</dd>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
            <div className={cn('h-full rounded-full', used >= 100 ? 'bg-red-500' : used >= 60 ? 'bg-amber-400' : 'bg-green-500')} style={{ width: `${used}%` }} />
          </div>
        </div>
        <div className={row}>
          <dt className="text-slate-500">Losses in a row today</dt>
          <dd className="font-mono font-semibold">
            {risk.lossesInRow} of {s.pauseAfterLosses}
          </dd>
        </div>
        <div className={row}>
          <dt className="text-slate-500">Money at risk in open trades</dt>
          <dd className="font-mono font-semibold">up to {(risk.open.length * s.riskPct).toFixed(2)}%</dd>
        </div>
      </dl>
    </section>
  );
}

function OpenTrades({ risk }: { risk: RiskState }) {
  const { refreshRisk, ticks } = useDesk();
  const [busy, setBusy] = useState('');
  const close = async (id: string, pair: string) => {
    const exitPrice = ticks.find((t) => t.symbol === pair)?.price;
    if (!exitPrice) return toast.error('The live price is unavailable, so the trade cannot be closed right now.');
    setBusy(id);
    try {
      const res = await fetch(`/api/trades/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ exitPrice }) });
      const d = await res.json();
      if (d.success) toast.success(`${pair} paper trade closed`);
      else toast.error(d.message);
      refreshRisk();
    } catch {
      toast.error('Network error. Please try again.');
    } finally {
      setBusy('');
    }
  };
  return (
    <section className="panel overflow-hidden">
      <h2 className="border-b border-border px-5 py-3.5 text-sm font-semibold">Open paper trades</h2>
      {risk.open.length === 0 ? (
        <p className="p-5 text-sm text-slate-500">Nothing is open. A confirmed setup can be tracked from the dashboard.</p>
      ) : (
        <ul className="divide-y divide-border">
          {risk.open.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <span className="font-medium">{t.pair}</span>
              <span className={cn('font-semibold', t.direction === 'BUY' ? 'text-long' : 'text-short')}>{t.direction}</span>
              <button
                type="button"
                disabled={busy === t.id}
                onClick={() => close(t.id, t.pair)}
                className="ml-auto h-11 rounded-[10px] border border-border px-3 text-xs font-medium transition-colors hover:bg-secondary disabled:opacity-60 lg:h-8"
              >
                {busy === t.id ? 'Closing…' : 'Close at live price'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Calculator({ settings }: { settings: RiskSettings }) {
  const { items, ticks } = useDesk();
  const [pair, setPair] = useState('EURUSD');
  const [typed, setTyped] = useState<{ entry: string; stop: string } | null>(null);
  const plan = items?.find((i) => i.pair === pair)?.desk?.levels;
  const digits = getPricePrecision(pair);
  const live = ticks.find((t) => t.symbol === pair);
  const entry = typed?.entry ?? (plan?.entry ?? live?.price)?.toFixed(digits) ?? '';
  const stop = typed?.stop ?? plan?.stopLoss.toFixed(digits) ?? '';
  const size = lotSize(pair, Number(entry), Number(stop), settings.balance, settings.riskPct, live?.spread ?? 0);

  return (
    <section className="panel p-5">
      <h2 className="text-sm font-semibold">How big should the trade be?</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="text-sm font-medium">
          Market
          <select
            value={pair}
            onChange={(e) => {
              setPair(e.target.value);
              setTyped(null);
            }}
            className={input}
          >
            {(ticks.length ? ticks.map((t) => t.symbol) : ['EURUSD']).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Entry price
          <input type="number" step="any" value={entry} onChange={(e) => setTyped({ entry: e.target.value, stop })} className={input} />
        </label>
        <label className="text-sm font-medium">
          Stop price
          <input type="number" step="any" value={stop} onChange={(e) => setTyped({ entry, stop: e.target.value })} className={input} />
        </label>
      </div>
      <div className="mt-5 rounded-[10px] bg-secondary p-4">
        {!settings.balance ? (
          <p className="text-sm text-slate-500">Save your account balance above to see a size.</p>
        ) : !size ? (
          <p className="text-sm text-slate-500">Enter an entry and a stop that are not the same.</p>
        ) : size.lots === 0 ? (
          <p className="text-sm">
            Even 0.01 lot would risk more than {settings.riskPct}% of your account with this stop. <strong>Skip this trade.</strong>
          </p>
        ) : (
          <>
            <p className="font-mono text-2xl font-semibold">{size.lots.toFixed(2)} lots</p>
            <p className="mt-1.5 text-sm text-slate-500">
              About ${size.lossAtStop.toLocaleString('en-US')} is lost if the stop is hit, spread included. Your limit is ${size.riskAmount.toFixed(2)}.
            </p>
          </>
        )}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-slate-500">
        For accounts in US dollars. One lot is counted as {contractSize(pair).toLocaleString('en-US')} units; brokers differ, so check yours. The size is always rounded down.
      </p>
    </section>
  );
}

export default function RiskPage() {
  const { risk, refreshRisk } = useDesk();
  useEffect(refreshRisk, [refreshRisk]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight lg:text-[28px]">Risk</h1>
        <p className="mt-1 text-sm text-slate-500">When to stop and how big to trade. The AI cannot change these rules.</p>
      </div>
      {risk ? (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Settings risk={risk} />
          <Status risk={risk} />
          <Calculator settings={risk.settings} />
          <OpenTrades risk={risk} />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="panel p-5"><div className="skeleton h-44" /></div>)}</div>
      )}
    </div>
  );
}
