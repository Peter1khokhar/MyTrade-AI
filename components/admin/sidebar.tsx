'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Users,
  Crown,
  BarChart3,
  TrendingUp,
  Settings,
  ArrowLeft,
} from 'lucide-react';

const menuItems = [
  { title: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { title: 'Users', href: '/admin/users', icon: Users },
  { title: 'Special Users', href: '/admin/special-users', icon: Crown },
  { title: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
  { title: 'Revenue', href: '/admin/revenue', icon: TrendingUp },
  { title: 'Settings', href: '/admin/settings', icon: Settings },
];

export function AdminSidebar() {
  const pathname = usePathname();

  return (
   <aside className="hidden lg:flex lg:flex-col w-64 h-screen bg-white dark:bg-[var(--background)] fixed left-0 top-0 transition-colors">
      {/* Logo */}
      <div className="h-16 flex items-center gap-2.5 px-5 ">
        <div className="w-8 h-8 rounded-lg bg-[var(--primary)] flex items-center justify-center">
          <span className="text-white text-xs font-bold">A</span>
        </div>
        <div>
          <h1 className="font-semibold text-slate-900 dark:text-white leading-tight text-sm">
            Admin Panel
          </h1>
          <p className="text-[10px] text-slate-500 dark:text-[var(--muted-foreground)]">
            MyTrade AI
          </p>
        </div>
      </div>

      {/* Menu */}
      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== '/admin' && pathname.startsWith(item.href));

          return (
            <Link
  key={item.href}
  href={item.href}
  className={cn(
    'flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm font-light transition-all',
    isActive
      ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400'
      : 'text-slate-600 dark:text-[var(--muted-foreground)] hover:bg-slate-50 dark:hover:bg-[var(--surface-2)] hover:text-slate-900 dark:hover:text-white'
  )}
>
  <Icon className="w-4 h-4" strokeWidth={1.5} />
              <span>{item.title}</span>
            </Link>
          );
        })}
      </nav>

      {/* Back to App */}
      <div className="p-3 ">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-2.5 py-2 text-xs text-slate-500 dark:text-[var(--muted-foreground)] hover:text-slate-900 dark:hover:text-white rounded-md transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to App</span>
        </Link>
      </div>
    </aside>
  );
}