'use client';

import { useEffect, useState } from 'react';
import { useDesk } from '@/lib/context/desk-context';
import type { DeskItem } from '@/lib/market/scan';

/** One market's desk reading: from the shared scan, or asked for on its own when it is not part of it. */
export function useDeskItem(pair: string): DeskItem | null {
  const { items } = useDesk();
  const [extra, setExtra] = useState<DeskItem | null>(null);
  const scanned = items?.find((i) => i.pair === pair);
  const needsOwn = items !== null && !scanned;

  useEffect(() => {
    if (!needsOwn) return;
    let alive = true;
    const load = () =>
      fetch(`/api/desk?pair=${pair}`)
        .then((r) => r.json())
        .then((d) => alive && d.success && setExtra(d.item))
        .catch(() => {});
    load();
    const id = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [pair, needsOwn]);

  return scanned ?? (extra?.pair === pair ? extra : null);
}
