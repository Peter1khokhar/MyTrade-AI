// ═══════════════════════════════════════════════════════════
// Instrument metadata — asset class, price precision, risk params
// ═══════════════════════════════════════════════════════════

export type AssetClass = 'FOREX' | 'METAL' | 'CRYPTO' | 'INDEX' | 'ENERGY';

export function getAssetClass(pair: string): AssetClass {
  const p = pair.toUpperCase();
  if (p.startsWith('BTC') || p.startsWith('ETH')) return 'CRYPTO';
  if (p === 'NAS100' || p === 'US30') return 'INDEX';
  if (p.includes('OIL')) return 'ENERGY';
  if (p.startsWith('XAU') || p.startsWith('XAG') || p.startsWith('XCU') || p.startsWith('PAXG')) return 'METAL';
  return 'FOREX';
}

/** Decimal places a broker would quote this instrument at. */
export function getPricePrecision(pair: string): number {
  const p = pair.toUpperCase();
  const cls = getAssetClass(p);
  if (cls === 'CRYPTO') return 2;
  if (cls === 'INDEX') return 1;
  if (cls === 'ENERGY') return 2;
  if (p.startsWith('XAG')) return 3;
  if (p.startsWith('XCU')) return 4;
  if (cls === 'METAL') return 2;
  if (p.endsWith('JPY')) return 3;
  return 5;
}

export function roundPrice(pair: string, price: number): number {
  const d = getPricePrecision(pair);
  return Number(price.toFixed(d));
}

/** Size of one "pip" for display of move sizes. */
export function getPipSize(pair: string): number {
  const p = pair.toUpperCase();
  const cls = getAssetClass(p);
  if (cls === 'FOREX') return p.endsWith('JPY') ? 0.01 : 0.0001;
  if (p.startsWith('XAG')) return 0.01;
  if (cls === 'METAL' || cls === 'ENERGY') return 0.1;
  return 1;
}

/** Stop distance bounds, in multiples of the entry-timeframe ATR. */
export function getStopBounds(cls: AssetClass): { min: number; fallback: number; max: number } {
  switch (cls) {
    case 'CRYPTO':
      return { min: 1.5, fallback: 2.5, max: 4.5 };
    case 'INDEX':
    case 'ENERGY':
      return { min: 1.2, fallback: 2.0, max: 3.5 };
    case 'METAL':
      return { min: 1.0, fallback: 1.8, max: 3.0 };
    default:
      return { min: 1.0, fallback: 1.5, max: 3.0 };
  }
}

/** Assets that trade around the clock and ignore FX killzones. */
export function ignoresKillzones(cls: AssetClass) {
  return cls === 'CRYPTO';
}
