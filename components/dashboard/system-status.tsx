'use client';

import { useDesk } from '@/lib/context/desk-context';
import type { AiState } from '@/lib/ai/model';
import { cn } from '@/lib/utils';

export const AI_TEXT: Record<AiState, { label: string; hint: string; tone: string }> = {
  online: { label: 'AI online', hint: 'Gemini answered in the last 30 minutes.', tone: 'bg-green-400' },
  ready: { label: 'AI ready', hint: 'Gemini is set up and has not been needed yet.', tone: 'bg-green-400' },
  busy: { label: 'AI busy', hint: 'The free Gemini models are overloaded. The rules keep working without it.', tone: 'bg-amber-400' },
  off: { label: 'AI off', hint: 'Gemini is not reachable with the current key. The rules keep working without it.', tone: 'bg-red-500' },
};

function Dot({ tone, live }: { tone: string; live: boolean }) {
  return <span className={cn('size-2 shrink-0 rounded-full', tone, live && 'animate-pulse-dot')} aria-hidden />;
}

/** Market data and AI are shown apart, because one can work while the other does not. */
export function SystemStatus() {
  const { pricesOk, ticksLoaded, ai } = useDesk();
  const a = ai && AI_TEXT[ai];
  return (
    <div className="flex items-center gap-2 whitespace-nowrap text-xs font-medium">
      <div className="panel hidden h-9 items-center gap-3 !rounded-[10px] px-3 md:flex">
        <span className="flex items-center gap-1.5" title={pricesOk ? 'Prices are updating.' : 'Prices are not updating right now.'}>
          <Dot tone={!ticksLoaded ? 'bg-slate-400' : pricesOk ? 'bg-green-400' : 'bg-red-500'} live={pricesOk} />
          {!ticksLoaded ? 'Prices…' : pricesOk ? 'Prices live' : 'Prices down'}
        </span>
        <span className="h-3 w-px bg-border" />
        <span className="flex items-center gap-1.5" title={a?.hint}>
          <Dot tone={a?.tone ?? 'bg-slate-400'} live={ai === 'online'} />
          {a?.label ?? 'AI…'}
        </span>
      </div>
      <span
        className="inline-flex h-7 items-center rounded-md border border-amber-500/40 bg-amber-500/10 px-2 text-warning"
        title="Demo account: trades are tracked on paper only. This app never places real orders."
      >
        Demo
      </span>
    </div>
  );
}
