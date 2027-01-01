import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth/auth';
import connectDB from '@/lib/db/connect';
import User from '@/lib/db/models/User';
import { getRiskState } from '@/lib/trades/risk';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Please sign in' }, { status: 401 });
  try {
    return NextResponse.json({ success: true, risk: await getRiskState(session.user.id) });
  } catch (e) {
    console.error('[risk]', e);
    return NextResponse.json({ success: false, message: 'Your risk settings could not be loaded.' }, { status: 500 });
  }
}

const schema = z.object({
  balance: z.number().min(0).max(100_000_000),
  riskPct: z.number().min(0.1, 'Risk per trade must be between 0.1% and 2%').max(2, 'Risk per trade must be between 0.1% and 2%'),
  dailyLossPct: z.number().min(0.5, 'The daily limit must be between 0.5% and 5%').max(5, 'The daily limit must be between 0.5% and 5%'),
  maxOpen: z.number().int().min(1, 'Open trades must be between 1 and 10').max(10, 'Open trades must be between 1 and 10'),
  pauseAfterLosses: z.number().int().min(1, 'The pause must be after 1 to 5 losses').max(5, 'The pause must be after 1 to 5 losses'),
});

export async function PUT(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Please sign in' }, { status: 401 });
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ success: false, message: body.error.issues[0].message }, { status: 400 });
  try {
    await connectDB();
    await User.updateOne({ _id: session.user.id }, { $set: { risk: body.data } });
    return NextResponse.json({ success: true, risk: await getRiskState(session.user.id) });
  } catch (e) {
    console.error('[risk]', e);
    return NextResponse.json({ success: false, message: 'Your risk settings could not be saved.' }, { status: 500 });
  }
}
