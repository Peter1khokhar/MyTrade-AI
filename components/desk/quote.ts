import type { LiveTick } from '@/lib/context/desk-context';
import { getAssetClass, getPipSize } from '@/lib/market/instruments';

/** How old a price is, in words. */
export function freshness(t?: LiveTick): string {
  if (!t) return '';
  if (t.marketOpen === false) return 'Closed';
  if (t.ageSec === undefined) return '';
  return t.ageSec < 60 ? 'Live' : t.ageSec < 1800 ? `${Math.round(t.ageSec / 60)} min old` : 'Closed';
}

export function spreadText(t?: LiveTick): string {
  if (t?.spread === undefined) return '';
  return getAssetClass(t.symbol) === 'FOREX' ? `${(t.spread / getPipSize(t.symbol)).toFixed(1)} pips` : t.spread.toFixed(2);
}
