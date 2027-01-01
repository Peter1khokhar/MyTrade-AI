import connectDB from '@/lib/db/connect';
import AppSettings from '@/lib/db/models/AppSettings';

export interface PublicSettings {
  supportEmail: string;
  telegramUrl: string;
  twitterUrl: string;
}

const EMPTY: PublicSettings = { supportEmail: '', telegramUrl: '', twitterUrl: '' };

/** Never throws: a page must still open when the database is away. */
export async function getSettings(): Promise<PublicSettings> {
  try {
    await connectDB();
    const s = await AppSettings.findOne({ key: 'main' }).lean();
    return s ? { supportEmail: s.supportEmail, telegramUrl: s.telegramUrl, twitterUrl: s.twitterUrl } : EMPTY;
  } catch (e) {
    console.error('[settings]', e instanceof Error ? e.message : e);
    return EMPTY;
  }
}
