import type { AssetClass } from '@/lib/market/instruments';
import type { StrategyId } from '@/lib/ai/playbook';

export interface DeskPast {
  /** Share of trades that ended in profit */
  won: number;
  /** Average result in R (1R = the amount risked), after spread */
  avgR: number;
  trades: number;
  /** Money made divided by money lost; above 1 is a profit */
  profitFactor: number;
}

/**
 * Measured 2026-12-31 by running readDesk and the real trade plan over Yahoo 5M candles
 * (about 79 days, no AI review, no news filter). Forex is the seven major pairs, other is gold, silver,
 * bitcoin and oil. Under three months is short, so these are a first look and not proof.
 * Re-measure when a rule in desk.ts changes.
 */
export const DESK_PAST_DAYS = 79;
export const DESK_PAST: Record<'FOREX' | 'OTHER', Record<StrategyId, DeskPast>> = {
  FOREX: {
    TREND_PULLBACK: { won: 40, avgR: -0.12, trades: 788, profitFactor: 0.8 },
    BREAKOUT_RETEST: { won: 42, avgR: -0.03, trades: 189, profitFactor: 0.96 },
    RANGE_FADE: { won: 33, avgR: -0.17, trades: 61, profitFactor: 0.75 },
    LIQUIDITY_SWEEP: { won: 44, avgR: 0.05, trades: 151, profitFactor: 1.08 },
  },
  OTHER: {
    TREND_PULLBACK: { won: 48, avgR: 0.11, trades: 388, profitFactor: 1.21 },
    BREAKOUT_RETEST: { won: 51, avgR: 0.16, trades: 108, profitFactor: 1.34 },
    RANGE_FADE: { won: 50, avgR: 0.2, trades: 22, profitFactor: 1.41 },
    LIQUIDITY_SWEEP: { won: 41, avgR: -0.08, trades: 81, profitFactor: 0.86 },
  },
};

export const deskPast = (cls: AssetClass, id: StrategyId): DeskPast => DESK_PAST[cls === 'FOREX' ? 'FOREX' : 'OTHER'][id];
