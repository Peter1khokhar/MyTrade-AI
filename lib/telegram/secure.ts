import { createHmac, timingSafeEqual } from 'node:crypto';

const sign = (text: string) => createHmac('sha256', process.env.TELEGRAM_BOT_TOKEN ?? '').update(text).digest('hex');

function same(a: string, b: string) {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Telegram sends this back with every update, so nobody else can talk to the webhook. */
export const webhookSecret = () => sign('webhook');
export const isFromTelegram = (req: Request) =>
  !!process.env.TELEGRAM_BOT_TOKEN && same(req.headers.get('x-telegram-bot-api-secret-token') ?? '', webhookSecret());

const LINK_SEC = 3600;

/** A one-hour start code. Knowing someone's user id is not enough to receive their alerts. */
export function makeStartCode(userId: string): string {
  const body = `${userId}_${(Math.floor(Date.now() / 1000) + LINK_SEC).toString(36)}`;
  return `c_${body}_${sign(body).slice(0, 24)}`;
}

export function readStartCode(code: string): string | null {
  const m = code.match(/^c_([0-9a-f]{24})_([0-9a-z]{1,10})_([0-9a-f]{24})$/);
  if (!m || !process.env.TELEGRAM_BOT_TOKEN) return null;
  if (!same(m[3], sign(`${m[1]}_${m[2]}`).slice(0, 24))) return null;
  return parseInt(m[2], 36) * 1000 > Date.now() ? m[1] : null;
}

let registered = false;

/** Tells Telegram about the secret. Only on the live site, once per server. */
export async function ensureWebhook(): Promise<void> {
  const base = process.env.APP_URL || process.env.NEXTAUTH_URL;
  if (registered || process.env.VERCEL_ENV !== 'production' || !process.env.TELEGRAM_BOT_TOKEN || !base) return;
  try {
    const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: `${base.replace(/\/$/, '')}/api/telegram/webhook`, secret_token: webhookSecret(), allowed_updates: ['message'] }),
      signal: AbortSignal.timeout(8_000),
    });
    registered = (await res.json()).ok === true;
    if (!registered) console.error('[telegram] webhook could not be registered');
  } catch {
    console.error('[telegram] webhook could not be registered');
  }
}
