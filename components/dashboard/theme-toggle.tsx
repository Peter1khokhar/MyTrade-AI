'use client';

import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { MoonStar, CloudMoon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Switches between the two dark themes, Midnight Slate and Soft Slate. */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  // false during SSR, true on the client — avoids a hydration mismatch on the icon
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const soft = mounted && resolvedTheme === 'soft';
  const label = soft ? 'Soft Slate theme is on. Switch to Midnight Slate' : 'Midnight Slate theme is on. Switch to Soft Slate';

  return (
    <button
      type="button"
      onClick={() => setTheme(soft ? 'midnight' : 'soft')}
      aria-label={label}
      title={label}
      className={cn('inline-flex size-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-accent hover:text-foreground', className)}
    >
      {soft ? <CloudMoon className="size-[18px]" strokeWidth={1.9} /> : <MoonStar className="size-[18px]" strokeWidth={1.9} />}
    </button>
  );
}
