'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AiState } from '@/lib/ai/model';
import type { DeskItem } from '@/lib/market/scan';
import type { NewsEvent } from '@/lib/market/news';
import type { RiskState } from '@/lib/trades/risk';

export interface LiveTick {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  spread?: number;
  ageSec?: number;
  marketOpen?: boolean;
}

interface DeskValue {
  ticks: LiveTick[];
  ticksLoaded: boolean;
  /** The last price request worked */
  pricesOk: boolean;
  /** Scanned markets, best first; null until the first scan is back */
  items: DeskItem[] | null;
  scanFailed: boolean;
  ai: AiState | null;
  /** Null when the calendar could not be read */
  news: NewsEvent[] | null;
  risk: RiskState | null;
  setRisk: (r: RiskState) => void;
  refreshRisk: () => void;
}

const Ctx = createContext<DeskValue | null>(null);

export function useDesk(): DeskValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useDesk needs DeskProvider');
  return v;
}

/** Repeats while the tab is visible, and once right when it becomes visible again. */
function usePolling(run: () => void, ms: number) {
  useEffect(() => {
    run();
    const tick = () => document.visibilityState === 'visible' && run();
    const id = setInterval(tick, ms);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [run, ms]);
}

export function DeskProvider({ children }: { children: ReactNode }) {
  const [prices, setPrices] = useState<{ ticks: LiveTick[]; loaded: boolean; ok: boolean }>({ ticks: [], loaded: false, ok: false });
  const [scan, setScan] = useState<{ items: DeskItem[] | null; ai: AiState | null; news: NewsEvent[] | null; failed: boolean }>({ items: null, ai: null, news: null, failed: false });
  const [risk, setRisk] = useState<RiskState | null>(null);

  const loadPrices = useCallback(() => {
    fetch('/api/market/ticker')
      .then((r) => r.json())
      .then((d) => {
        if (!d.success || d.data.length === 0) throw new Error();
        setPrices({ ticks: d.data, loaded: true, ok: true });
      })
      // Keep the last prices, but do not call them live.
      .catch(() => setPrices((p) => ({ ...p, loaded: true, ok: false })));
  }, []);
  const loadScan = useCallback(() => {
    fetch('/api/desk')
      .then((r) => r.json())
      .then((d) => {
        if (!d.success) throw new Error();
        setScan({ items: d.items, ai: d.ai, news: d.news, failed: false });
      })
      .catch(() => setScan((s) => ({ ...s, failed: true })));
  }, []);
  const refreshRisk = useCallback(() => {
    fetch('/api/risk')
      .then((r) => r.json())
      .then((d) => d.success && setRisk(d.risk))
      .catch(() => {});
  }, []);

  usePolling(loadPrices, 20_000);
  usePolling(loadScan, 60_000);
  usePolling(refreshRisk, 120_000);

  const value = useMemo(
    () => ({ ticks: prices.ticks, ticksLoaded: prices.loaded, pricesOk: prices.ok, items: scan.items, scanFailed: scan.failed, ai: scan.ai, news: scan.news, risk, setRisk, refreshRisk }),
    [prices, scan, risk, refreshRisk]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
