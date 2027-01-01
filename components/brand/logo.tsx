import Link from 'next/link';
import { ChartNoAxesCombined } from 'lucide-react';
import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-primary text-primary-foreground', className)} aria-hidden>
      <ChartNoAxesCombined className="size-5" strokeWidth={2.2} />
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
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className={cn('whitespace-nowrap text-[15px] font-bold tracking-tight', onDark ? 'text-white' : 'text-foreground')}>
          MYTRADE <span className="text-primary">AI.</span>
        </span>
        {subtitle && <span className="mt-1.5 whitespace-nowrap text-[11px] text-slate-500">{subtitle}</span>}
      </span>
    </Link>
  );
}
