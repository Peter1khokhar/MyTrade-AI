'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, FlaskConical } from 'lucide-react';
import { cn } from '@/lib/utils';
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
                      'group relative flex items-center min-h-11 gap-3 rounded-xl px-3 py-2 text-[13px] lg:min-h-0 font-medium transition-colors',
                      active
                        ? 'bg-linear-to-r from-primary/15 to-primary/[0.03] text-foreground'
                        : 'text-slate-500 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/40 dark:hover:text-white'
                    )}
                  >
                    {active && (
                      <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-primary shadow-[0_0_14px_2px_var(--primary)]" aria-hidden />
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
      <Link href="/performance" onClick={onNavigate} className="glow-edge group block rounded-xl border border-border bg-linear-to-br from-card to-primary/15 p-4 transition-colors hover:to-primary/25">
        <p className="flex items-center justify-between text-sm font-semibold">
          <span className="flex items-center gap-2"><FlaskConical className="size-4 text-primary" aria-hidden /> Free while testing</span> <ArrowUpRight className="size-4 text-slate-400" />
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">See if the signals really make a profit.</p>
      </Link>
    </div>
  );
}

/** Who is signed in, on top of the menu. */
export function ProfileCard({ name, email, onNavigate }: { name?: string | null; email?: string | null; onNavigate?: () => void }) {
  return (
    <Link href="/profile" onClick={onNavigate} className="flex min-w-0 items-center gap-3 border-b border-border px-5 py-4 transition-colors hover:bg-primary/5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary ring-2 ring-primary/40" aria-hidden>
        {(name || 'T').slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{name || 'Trader'}</span>
        <span className="block truncate text-xs text-slate-500">{email}</span>
      </span>
    </Link>
  );
}

export function Sidebar({ userName, userEmail }: { userName?: string | null; userEmail?: string | null }) {
  return (
    <aside className="panel fixed inset-y-3 left-3 z-30 hidden w-[232px] flex-col overflow-hidden lg:flex">
      <ProfileCard name={userName} email={userEmail} />
      <SidebarNav />
      <TestingCard />
    </aside>
  );
}
