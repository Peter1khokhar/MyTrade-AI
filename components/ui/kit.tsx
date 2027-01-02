import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, CircleAlert, CircleCheck, Hourglass, Loader2, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Shared pieces of the "Teal Glow" look. Use these on every page instead of page-own cards and chips. */

export function PageHeader({ title, text, action }: { title: ReactNode; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold lg:text-[28px]">{title}</h1>
        {text && <p className="mt-1 text-sm text-muted-foreground">{text}</p>}
      </div>
      {action}
    </div>
  );
}

const TONE = { plain: 'text-foreground', accent: 'text-primary', long: 'text-long', short: 'text-short', wait: 'text-warning' } as const;
export type Tone = keyof typeof TONE;

export function Stat({ label, value, hint, icon: Icon, tone = 'plain' }: { label: string; value: ReactNode; hint?: ReactNode; icon: LucideIcon; tone?: Tone }) {
  return (
    <div className="panel p-4 lg:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary', tone === 'plain' ? 'text-primary' : TONE[tone])} aria-hidden>
          <Icon className="size-4" strokeWidth={1.9} />
        </span>
      </div>
      <p className={cn('mt-2 truncate text-2xl font-semibold tabular-nums', TONE[tone])}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** A card with a titled top line. */
export function Section({ title, text, icon: Icon, tone = 'accent', action, className, children }: { title: ReactNode; text?: ReactNode; icon?: LucideIcon; tone?: Tone; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn('panel p-5', className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {Icon && (
            <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary', TONE[tone])} aria-hidden>
              <Icon className="size-4" strokeWidth={1.9} />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-semibold">{title}</h2>
            {text && <p className="text-xs text-muted-foreground">{text}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Chip({ active, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        'inline-flex min-h-10 items-center justify-center gap-1 rounded-full border px-3.5 text-xs font-medium transition-colors lg:min-h-8',
        active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-secondary/60 text-foreground hover:border-primary/50 hover:bg-primary/10',
        className
      )}
      {...props}
    />
  );
}

export function Notice({ tone, children, className }: { tone: 'good' | 'bad'; children: ReactNode; className?: string }) {
  const Icon = tone === 'good' ? CircleCheck : CircleAlert;
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={cn('flex items-start gap-2.5 rounded-xl border p-3.5 text-sm', tone === 'good' ? 'border-long/30 bg-long/10' : 'border-short/30 bg-short/10', className)}>
      <Icon className={cn('mt-0.5 size-4 shrink-0', tone === 'good' ? 'text-long' : 'text-short')} aria-hidden />
      <span>{children}</span>
    </div>
  );
}

export function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel glow-edge flex flex-col items-center px-6 py-14 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-primary/15 text-primary shadow-[0_0_40px_color-mix(in_srgb,var(--primary)_30%,transparent)]" aria-hidden>
        <Icon className="size-6" strokeWidth={1.8} />
      </span>
      <h2 className="mt-5 text-lg font-semibold">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Loading() {
  return (
    <div className="flex justify-center py-16" role="status" aria-label="Loading">
      <Loader2 className="size-7 animate-spin text-primary" />
    </div>
  );
}

export function SideTag({ side }: { side: string }) {
  const Icon = side === 'BUY' ? ArrowUpRight : side === 'SELL' ? ArrowDownRight : Hourglass;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', side === 'BUY' ? 'bg-long/15 text-long' : side === 'SELL' ? 'bg-short/15 text-short' : 'bg-warning/15 text-warning')}>
      <Icon className="size-3.5" aria-hidden /> {side}
    </span>
  );
}

/** One label and value on a line. */
export function Row({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-3 text-sm last:border-0">
      <span className="flex items-center gap-2.5 text-muted-foreground">{label}</span>
      <span className={cn('min-w-0 truncate text-right font-medium', className)}>{children}</span>
    </div>
  );
}
