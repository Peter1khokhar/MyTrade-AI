'use client';

import { useEffect, useState } from 'react';
import { signOut } from 'next-auth/react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { LogOut, Menu, Settings, UserRound, Bell, X, Zap } from 'lucide-react';
import { useNotifications } from '@/lib/context/notification-context';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Logo } from '@/components/brand/logo';
import { MobileSidebar } from './mobile-sidebar';
import { ThemeToggle } from './theme-toggle';
import { SessionStatus } from './session-status';
import { findNavItem } from './nav-config';
import { cn } from '@/lib/utils';

interface TopbarProps {
  userName?: string | null;
  userEmail?: string | null;
}

export function Topbar({ userName, userEmail }: TopbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { unreadCount } = useNotifications();

  const current = findNavItem(pathname);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await signOut({ redirect: false });
    router.push('/login');
    router.refresh();
  };

  const initials = userName
    ? userName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  return (
    <>
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-[color-mix(in_oklab,var(--background)_82%,transparent)] px-4 backdrop-blur-xl dark:border-slate-800/80 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex size-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="size-5" />
          </button>
          <div className="lg:hidden">
            <Logo href="/dashboard" />
          </div>
          <div className="hidden min-w-0 lg:block">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{current?.title ?? 'MyTrade AI'}</p>
            {current?.description && <p className="truncate text-xs text-slate-500">{current.description}</p>}
          </div>
        </div>

        <div className="flex items-center gap-1.5 lg:gap-2">
          <SessionStatus />

          <Link
            href="/signals"
            className="hidden h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-[13px] font-medium text-white transition-colors hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 sm:inline-flex"
          >
            <Zap className="size-3.5" strokeWidth={2.2} />
            New signal
          </Link>

          <Link
            href="/notifications"
            className="relative inline-flex size-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ''}`}
          >
            <Bell className="size-[18px]" strokeWidth={1.9} />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-semibold leading-4 text-white ring-2 ring-[var(--background)]">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </Link>

          <ThemeToggle />

          <DropdownMenu>
            <DropdownMenuTrigger className="ml-1 flex cursor-pointer items-center gap-2.5 rounded-lg p-1 outline-none transition-colors hover:bg-slate-100 dark:hover:bg-slate-800">
              <span className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-purple-600 text-xs font-semibold text-white">
                {initials}
              </span>
              <span className="hidden pr-1 text-left xl:block">
                <span className="block max-w-[160px] truncate text-[13px] font-medium leading-tight text-slate-900 dark:text-white">
                  {userName || 'Trader'}
                </span>
                <span className="block max-w-[160px] truncate text-[11px] leading-tight text-slate-500">{userEmail}</span>
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="px-2 py-1.5 xl:hidden">
                <p className="truncate text-sm font-medium">{userName || 'Trader'}</p>
                <p className="truncate text-xs text-slate-500">{userEmail}</p>
              </div>
              <DropdownMenuSeparator className="xl:hidden" />
              <DropdownMenuItem onClick={() => router.push('/profile')}>
                <UserRound className="mr-2 size-4" /> Profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push('/settings')}>
                <Settings className="mr-2 size-4" /> Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} disabled={isLoggingOut} className="text-red-600 focus:text-red-600 dark:text-red-400">
                <LogOut className="mr-2 size-4" /> {isLoggingOut ? 'Signing out…' : 'Sign out'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Mobile drawer */}
      <div
        className={cn(
          'fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
        onClick={() => setMobileOpen(false)}
        aria-hidden
      />
      <div
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-[var(--background)] shadow-2xl transition-transform duration-300 ease-out dark:border-slate-800 lg:hidden',
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <Logo href="/dashboard" />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close navigation"
          >
            <X className="size-5" />
          </button>
        </div>
        <MobileSidebar onClose={() => setMobileOpen(false)} />
      </div>
    </>
  );
}
