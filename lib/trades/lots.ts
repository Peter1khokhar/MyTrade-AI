import { getAssetClass } from '@/lib/market/instruments';

/** Units in one standard lot. Brokers differ, so the page asks people to check theirs. */
export function contractSize(pair: string): number {
  const cls = getAssetClass(pair);
  if (cls === 'FOREX') return 100_000;
  if (pair.startsWith('XAG')) return 5_000;
  if (pair.startsWith('XCU')) return 25;
  if (cls === 'METAL') return 100;
  if (cls === 'ENERGY') return 1_000;
  return 1;
}

export const LOT_STEP = 0.01;

export interface LotResult {
  riskAmount: number;
  units: number;
  /** Rounded down, never up */
  lots: number;
  /** What the rounded size really loses at the stop, in dollars */
  lossAtStop: number;
}

/** Dollar account only. Lots = risk ÷ (stop distance × value of a price move per lot). */
export function lotSize(pair: string, entry: number, stop: number, balance: number, riskPct: number, costPerUnit = 0): LotResult | null {
  const distance = Math.abs(entry - stop) + costPerUnit;
  if (!(entry > 0) || !(stop > 0) || entry === stop || !(balance > 0) || !(riskPct > 0)) return null;
  const riskAmount = (balance * riskPct) / 100;
  // USDJPY and the like are priced in the other currency, so a price move is worth 1/price dollars.
  const lossPerUnit = distance / (pair.startsWith('USD') ? entry : 1);
  const units = riskAmount / lossPerUnit;
  const size = contractSize(pair);
  const lots = Math.floor(units / size / LOT_STEP + 1e-9) * LOT_STEP;
  return { riskAmount, units, lots: Number(lots.toFixed(2)), lossAtStop: Number((lots * size * lossPerUnit).toFixed(2)) };
}
