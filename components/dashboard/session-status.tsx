'use client';

import { useEffect, useState } from 'react';
import { getKillzoneInfo, type KillzoneInfo } from '@/lib/indicators/killzone';
import { cn } from '@/lib/utils';

const SESSION_LABEL: Record<string, string> = {
  SYDNEY: 'Sydney',
  TOKYO: 'Tokyo',
  LONDON: 'London',
  NEW_YORK: 'New York',
  LONDON_NY_OVERLAP: 'London · NY overlap',
  DEAD_ZONE: 'Low liquidity',
};

export function useKillzone() {
  const [info, setInfo] = useState<KillzoneInfo | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setNow(d);
      setInfo(getKillzoneInfo(d));
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  return { info, now };
}

export function sessionLabel(s?: string) {
  return s ? SESSION_LABEL[s] ?? s : '—';
}

export function SessionStatus({ className }: { className?: string }) {
  const { info, now } = useKillzone();

  const tone =
    info?.quality === 'PRIME' ? 'bg-green-500' : info?.quality === 'GOOD' ? 'bg-amber-400' : 'bg-slate-400 dark:bg-slate-600';

  return (
    <div
      className={cn(
        'hidden items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900 md:flex',
        className
      )}
      title={info?.recommendation}
    >
      <span className="relative flex size-2">
        <span className={cn('absolute inline-flex size-full rounded-full opacity-60 animate-pulse-dot', tone)} />
        <span className={cn('relative inline-flex size-2 rounded-full', tone)} />
      </span>
      <span className="font-medium text-slate-700 dark:text-slate-200">{sessionLabel(info?.currentSession)}</span>
      <span className="h-3 w-px bg-slate-200 dark:bg-slate-700" />
      <span className="font-mono text-slate-500">
        {now
          ? now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC'
          : '--:-- UTC'}
      </span>
    </div>
  );
}
