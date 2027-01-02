'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, BarChart3, Crown, LayoutDashboard, Settings, TrendingUp, Users } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { cn } from '@/lib/utils';

const ITEMS = [
  { title: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { title: 'Users', href: '/admin/users', icon: Users },
  { title: 'Special users', href: '/admin/special-users', icon: Crown },
  { title: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
  { title: 'Revenue', href: '/admin/revenue', icon: TrendingUp },
  { title: 'Settings', href: '/admin/settings', icon: Settings },
];

/** The admin menu, the same look as the app's own sidebar. Used on desktop and in the phone drawer. */
export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border px-5 py-5">
        <Logo />
        <p className="mt-2 text-xs text-muted-foreground">Admin panel</p>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-5">
        {ITEMS.map(({ title, href, icon: Icon }) => {
          const active = pathname === href || (href !== '/admin' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors lg:min-h-10',
                active ? 'bg-linear-to-r from-primary/15 to-primary/[0.03] text-foreground' : 'text-muted-foreground hover:bg-primary/5 hover:text-foreground'
              )}
            >
              {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-primary shadow-[0_0_14px_2px_var(--primary)]" aria-hidden />}
              <Icon className={cn('size-[17px] shrink-0', active && 'text-primary')} strokeWidth={1.9} />
              {title}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border p-3">
        <Link href="/dashboard" onClick={onNavigate} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-primary/5 hover:text-foreground">
          <ArrowLeft className="size-[17px]" /> Back to app
        </Link>
      </div>
    </div>
  );
}
