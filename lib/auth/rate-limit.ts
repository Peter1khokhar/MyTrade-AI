import connectDB from '@/lib/db/connect';
import RateLimit from '@/lib/db/models/RateLimit';

const bucket = (key: string, windowSec: number) => `${key}:${windowSec}:${Math.floor(Date.now() / 1000 / windowSec)}`;

/** Counts one use and says whether it is still within the limit. Kept in MongoDB, so every server shares it. */
export async function hit(key: string, max: number, windowSec: number): Promise<boolean> {
  await connectDB();
  const count = () =>
    RateLimit.findOneAndUpdate(
      { key: bucket(key, windowSec) },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + windowSec * 1000) } },
      { upsert: true, returnDocument: 'after' }
    ).lean();
  // Two first uses at the same moment can both try to create the row; the second attempt finds it.
  const row = await count().catch((e) => {
    if (e?.code === 11000) return count();
    throw e;
  });
  return (row?.count ?? 1) <= max;
}

/** Reads the limit without counting. */
export async function isOver(key: string, max: number, windowSec: number): Promise<boolean> {
  await connectDB();
  const row = await RateLimit.findOne({ key: bucket(key, windowSec) }).lean();
  return (row?.count ?? 0) >= max;
}

export function ipOf(req?: Request | null): string {
  return req?.headers?.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}

export const DAY = 86_400;
export const TOO_MANY = 'Too many tries. Please wait 15 minutes and try again.';
