import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { adminErrorStatus, requireAdmin } from '@/lib/auth/admin-check';
import { getSettings } from '@/lib/app-settings';
import AppSettings from '@/lib/db/models/AppSettings';

const link = (host: RegExp, message: string) =>
  z.string().trim().max(200).refine((s) => s === '' || (/^https:\/\//.test(s) && URL.canParse(s) && host.test(new URL(s).hostname)), message);

const schema = z.object({
  supportEmail: z.union([z.literal(''), z.string().trim().email('Enter a valid support email')]),
  telegramUrl: link(/(^|\.)(t\.me|telegram\.me)$/, 'The Telegram link must start with https://t.me/'),
  twitterUrl: link(/(^|\.)(x\.com|twitter\.com)$/, 'The X link must start with https://x.com/'),
});

const fail = (error: unknown) => {
  const status = adminErrorStatus(error);
  if (status === 500) console.error('[admin settings]', error);
  return NextResponse.json({ success: false, message: status === 403 ? 'Admin access required' : 'Settings could not be saved' }, { status });
};

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ success: true, settings: await getSettings() });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdmin();
    const body = schema.safeParse(await req.json().catch(() => null));
    if (!body.success) return NextResponse.json({ success: false, message: body.error.issues[0].message }, { status: 400 });
    await AppSettings.updateOne({ key: 'main' }, { $set: body.data }, { upsert: true });
    for (const p of ['/', '/privacy', '/terms']) revalidatePath(p);
    return NextResponse.json({ success: true, settings: body.data });
  } catch (error) {
    return fail(error);
  }
}
