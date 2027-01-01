'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/brand/logo';
import { NAV_GROUPS } from './nav-config';

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="eyebrow mb-1.5 px-3">{group.label}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(item.href + '/');
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'group relative flex items-center min-h-11 gap-3 rounded-[9px] px-3 py-2 text-[13.5px] lg:min-h-0 font-medium transition-colors',
                      active
                        ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                        : 'text-slate-500 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/40 dark:hover:text-white'
                    )}
                  >
                    {active && (
                      <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-primary" aria-hidden />
                    )}
                    <Icon
                      className={cn(
                        'size-[17px] shrink-0',
                        active ? 'text-primary' : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300'
                      )}
                      strokeWidth={1.9}
                    />
                    <span>{item.title}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** While the app is free, this points at the test that decides whether paid plans ever come. */
export function TestingCard({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="p-3">
      <Link href="/performance" onClick={onNavigate} className="group block rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent">
        <p className="flex items-center justify-between text-sm font-semibold">
          Free while testing <ArrowUpRight className="size-4 text-slate-400" />
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">See if the signals really make a profit.</p>
      </Link>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-background lg:flex">
      <div className="flex h-[66px] items-center px-5">
        <Logo href="/dashboard" subtitle="Market analyst" />
      </div>
      <SidebarNav />
      <TestingCard />
    </aside>
  );
}
