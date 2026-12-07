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
                      'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors',
                      active
                        ? 'bg-slate-100 text-slate-900 dark:bg-slate-800/70 dark:text-white'
                        : 'text-slate-500 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/40 dark:hover:text-white'
                    )}
                  >
                    {active && (
                      <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-blue-500" aria-hidden />
                    )}
                    <Icon
                      className={cn(
                        'size-[17px] shrink-0',
                        active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300'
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

export function UpgradeCard({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="p-3">
      <Link
        href="/pricing"
        onClick={onNavigate}
        className="group block rounded-xl border border-slate-200 bg-gradient-to-b from-white to-slate-50 p-4 transition-colors hover:border-slate-300 dark:border-slate-800 dark:from-slate-900 dark:to-slate-950 dark:hover:border-slate-700"
      >
        <div className="flex items-center justify-between">
          <span className="rounded-md bg-blue-500/10 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Pro
          </span>
          <ArrowUpRight className="size-4 text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </div>
        <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">Unlimited signals</p>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
          Auto-scanner, Telegram alerts and priority model access.
        </p>
      </Link>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white/70 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/60 lg:flex">
      <div className="flex h-16 items-center px-5">
        <Logo href="/dashboard" />
      </div>
      <SidebarNav />
      <UpgradeCard />
    </aside>
  );
}
