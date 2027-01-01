'use client';

import { useEffect, useRef, useState } from 'react';

/** Counts to a whole number in half a second. */
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const base = from.current;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let id = requestAnimationFrame(function step(now) {
      const p = still ? 1 : Math.min(1, (now - start) / 500);
      from.current = Math.round(base + (value - base) * (1 - (1 - p) ** 3));
      setShown(from.current);
      if (p < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <>{shown}</>;
}
