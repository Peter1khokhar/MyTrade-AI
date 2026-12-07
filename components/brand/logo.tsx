import Link from 'next/link';
import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'relative inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-slate-950 text-white ring-1 ring-white/10 dark:bg-white dark:text-slate-950',
        className
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-[18px]">
        <path d="M3 17.5 8.5 11l4 3.5L21 5.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="21" cy="5.5" r="1.9" fill="#4a74fb" />
      </svg>
    </span>
  );
}

export function Logo({
  href = '/',
  className,
  subtitle,
  onDark,
}: {
  href?: string;
  className?: string;
  subtitle?: string;
  /** Force light-on-dark styling regardless of theme (for always-dark panels). */
  onDark?: boolean;
}) {
  return (
    <Link href={href} className={cn('group flex items-center gap-2.5', className)}>
      <LogoMark className={onDark ? 'bg-white text-slate-950 dark:bg-white dark:text-slate-950' : undefined} />
      <span className="flex flex-col leading-none">
        <span className={cn('text-[15px] font-semibold tracking-tight', onDark ? 'text-white' : 'text-slate-900 dark:text-white')}>
          MyTrade<span className="text-slate-400 dark:text-slate-500"> AI</span>
        </span>
        {subtitle && <span className="mt-1 text-[11px] text-slate-500">{subtitle}</span>}
      </span>
    </Link>
  );
}
