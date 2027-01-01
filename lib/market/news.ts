// High-impact economic news, so nothing new is opened right around it.
// Free public weekly calendar (Forex Factory). If it cannot be read, that is said, never hidden.

export interface NewsEvent {
  title: string;
  currency: string;
  /** Unix seconds */
  time: number;
}

const URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const TTL_MS = 60 * 60_000;
const RETRY_MS = 10 * 60_000;
/** No new trades from this long before an event until this long after it */
export const NEWS_WINDOW_SEC = 30 * 60;

let saved: { events: NewsEvent[] | null; until: number } | null = null;
let pending: Promise<NewsEvent[] | null> | null = null;

/** This week's high-impact events, or null when the calendar is unavailable. */
export async function getNews(): Promise<NewsEvent[] | null> {
  if (saved && saved.until > Date.now()) return saved.events;
  pending ??= (async () => {
    try {
      const res = await fetch(URL, { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store', signal: AbortSignal.timeout(6_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = (await res.json()) as { title: string; country: string; date: string; impact: string }[];
      const events = raw
        .filter((e) => e.impact === 'High')
        .map((e) => ({ title: e.title, currency: e.country, time: Math.floor(new Date(e.date).getTime() / 1000) }))
        .filter((e) => Number.isFinite(e.time));
      saved = { events, until: Date.now() + TTL_MS };
    } catch (err) {
      console.warn('[news] calendar unavailable:', err instanceof Error ? err.message : err);
      // An older copy of the same week is still right.
      saved = { events: saved?.events ?? null, until: Date.now() + RETRY_MS };
    } finally {
      pending = null;
    }
    return saved!.events;
  })();
  return pending;
}

/** The currencies whose news moves this market. Everything outside forex is priced in dollars. */
export function newsCurrencies(pair: string): string[] {
  return /^(EUR|GBP|AUD|NZD|USD)(USD|JPY|CHF|CAD)$/.test(pair) ? [pair.slice(0, 3), pair.slice(3)] : ['USD'];
}

export function newsNear(events: NewsEvent[] | null, pair: string, nowSec: number): NewsEvent | null {
  const mine = newsCurrencies(pair);
  return events?.find((e) => mine.includes(e.currency) && Math.abs(e.time - nowSec) <= NEWS_WINDOW_SEC) ?? null;
}
