/** A signal is only fresh for four of its own candles. */
export const SIGNAL_LIFE_MS: Record<string, number> = { '15m': 3600_000, '30m': 2 * 3600_000, '1h': 4 * 3600_000, '4h': 16 * 3600_000, '1d': 4 * 86_400_000 };
