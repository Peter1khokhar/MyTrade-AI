import { ArrowDownRight, ArrowUpRight, CircleSlash, Clock, Hourglass } from 'lucide-react';
import type { DeskDecision } from '@/lib/ai/desk';
import { cn } from '@/lib/utils';

/** Always colour, icon and word together. A candidate is outlined in amber so it never looks like a real BUY. */
export function DecisionBadge({ decision, side, size = 'sm' }: { decision: DeskDecision; side: 'BUY' | 'SELL'; size?: 'sm' | 'lg' }) {
  const [Icon, text, tone] =
    decision === 'BUY'
      ? [ArrowUpRight, 'BUY', 'bg-green-500/15 text-long border-transparent']
      : decision === 'SELL'
        ? [ArrowDownRight, 'SELL', 'bg-red-500/15 text-short border-transparent']
        : decision === 'CANDIDATE'
          ? [Hourglass, `${side} candidate`, 'border-dashed border-amber-500/60 text-warning']
          : decision === 'WAIT'
            ? [Clock, 'WAIT', 'bg-amber-500/10 text-warning border-transparent']
            : [CircleSlash, 'No setup', 'bg-slate-500/10 text-slate-500 border-transparent'];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-md border font-semibold',
        size === 'lg' ? 'gap-2 px-3 py-1.5 text-lg' : 'gap-1 px-1.5 py-0.5 text-[11px]',
        tone
      )}
    >
      <Icon className={size === 'lg' ? 'size-5' : 'size-3'} strokeWidth={2.2} /> {text}
    </span>
  );
}
