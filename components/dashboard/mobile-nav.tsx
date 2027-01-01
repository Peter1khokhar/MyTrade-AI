'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bot, CandlestickChart, House, UserRound, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

const ITEMS = [
  { title: 'Home', href: '/dashboard', icon: House },
  { title: 'Markets', href: '/markets', icon: CandlestickChart },
  { title: 'AI', href: '/assistant', icon: Bot },
  { title: 'Signals', href: '/signals', icon: Zap },
  { title: 'Profile', href: '/profile', icon: UserRound },
];

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]  lg:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
        {ITEMS.map(({ title, href, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/');
          const main = href === '/assistant';
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn('flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium', active ? 'text-primary' : 'text-slate-500')}
              >
                {main ? (
                  <span className="flex size-8 items-center justify-center rounded-[9px] bg-primary text-primary-foreground">
                    <Icon className="size-5" />
                  </span>
                ) : (
                  <span className="flex size-8 items-center justify-center">
                    <Icon className="size-5" strokeWidth={1.9} />
                  </span>
                )}
                {title}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
