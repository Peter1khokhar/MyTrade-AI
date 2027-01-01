// ═══════════════════════════════════════════════════════════
// Risk rules — when to stop, and how big a trade may be.
// Kept apart from the AI on purpose: it can never talk its way past these.
// ═══════════════════════════════════════════════════════════

import connectDB from '@/lib/db/connect';
import Trade from '@/lib/db/models/Trade';
import User from '@/lib/db/models/User';
import { getAssetClass } from '@/lib/market/instruments';

export interface RiskSettings {
  /** Account balance in US dollars; 0 means not set */
  balance: number;
  riskPct: number;
  dailyLossPct: number;
  maxOpen: number;
  pauseAfterLosses: number;
}

export const DEFAULT_RISK: RiskSettings = { balance: 0, riskPct: 0.5, dailyLossPct: 1.5, maxOpen: 2, pauseAfterLosses: 2 };

export interface RiskState {
  settings: RiskSettings;
  open: { id: string; pair: string; direction: 'BUY' | 'SELL' }[];
  /** Today's closed result as a share of the account, at the chosen risk per trade */
  todayPct: number;
  lossesInRow: number;
  /** False when a rule says to open nothing new */
  canTrade: boolean;
  reasons: string[];
}

/** +1 when the trade gains from a stronger dollar, −1 when it loses from it, 0 outside forex and metals. */
export function dollarSide(pair: string, direction: 'BUY' | 'SELL'): -1 | 0 | 1 {
  const cls = getAssetClass(pair);
  if (cls !== 'FOREX' && cls !== 'METAL') return 0;
  return pair.startsWith('USD') === (direction === 'BUY') ? 1 : -1;
}

export async function getRiskSettings(userId: string): Promise<RiskSettings> {
  await connectDB();
  const user = await User.findById(userId).select('risk').lean();
  const own = Object.fromEntries(Object.entries(user?.risk ?? {}).filter(([k, v]) => k in DEFAULT_RISK && typeof v === 'number'));
  return { ...DEFAULT_RISK, ...own };
}

export async function getRiskState(userId: string, now = new Date()): Promise<RiskState> {
  const settings = await getRiskSettings(userId);
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const [open, closed] = await Promise.all([
    Trade.find({ userId, status: 'ACTIVE' }).sort({ createdAt: -1 }).select('pair direction').lean(),
    Trade.find({ userId, status: 'CLOSED', exitTime: { $gte: dayStart }, rResult: { $ne: null } }).sort({ exitTime: -1 }).select('rResult').lean(),
  ]);

  const todayPct = Number((closed.reduce((a, t) => a + (t.rResult ?? 0), 0) * settings.riskPct).toFixed(2));
  const firstWin = closed.findIndex((t) => (t.rResult ?? 0) >= 0);
  const lossesInRow = firstWin === -1 ? closed.length : firstWin;

  const reasons: string[] = [];
  if (todayPct <= -settings.dailyLossPct) reasons.push(`Today's loss reached your ${settings.dailyLossPct}% limit. No new trades until tomorrow (UTC).`);
  if (lossesInRow >= settings.pauseAfterLosses) reasons.push(`${lossesInRow} losses in a row today. Pause until tomorrow (UTC).`);
  if (open.length >= settings.maxOpen) reasons.push(`${open.length} trades are open and your limit is ${settings.maxOpen}. Wait for one to close.`);

  return {
    settings,
    open: open.map((t) => ({ id: String(t._id), pair: t.pair, direction: t.direction })),
    todayPct,
    lossesInRow,
    canTrade: reasons.length === 0,
    reasons,
  };
}

/** A new trade that would double up on a bet already open. */
export function correlationWarning(state: RiskState, pair: string, direction: 'BUY' | 'SELL'): string | null {
  const side = dollarSide(pair, direction);
  const twin = state.open.find((t) => t.pair === pair) ?? (side === 0 ? undefined : state.open.find((t) => dollarSide(t.pair, t.direction) === side));
  if (!twin) return null;
  return twin.pair === pair
    ? `You already have a ${pair} trade open.`
    : `Your open ${twin.pair} ${twin.direction} bets on the dollar the same way, so both can lose together.`;
}
