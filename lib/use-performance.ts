'use client';

import { useEffect, useState } from 'react';
import type { DeskPast } from '@/lib/ai/desk-past';

export interface Summary {
  trades: number;
  winRate: number | null;
  profitFactor: number | null;
  totalR: number;
  drawdownR: number;
}

export interface ForwardGroup extends Summary {
  name: string;
  avgR: number | null;
  low: number | null;
  high: number | null;
  verdict: 'EARLY' | 'PROFIT' | 'LOSS' | 'UNCLEAR';
}

export interface Performance {
  /** The app's own trades on every confirmed setup */
  forward: { since: string | null; open: number; needed: number; groups: ForwardGroup[] };
  overall: Summary;
  oldTrades: number;
  equity: { time: string; r: number; pair: string; result: number }[];
  strategies: (Summary & { name: string })[];
  testing: { days: number; rows: { name: string; forex: DeskPast; other: DeskPast }[] };
}

export function usePerformance() {
  const [data, setData] = useState<Performance | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    fetch('/api/performance')
      .then((r) => r.json())
      .then((d) => (d.success ? setData(d) : setError(d.message)))
      .catch(() => setError('Your results could not be loaded. Check your connection and reload.'));
  }, []);
  return { data, error };
}
