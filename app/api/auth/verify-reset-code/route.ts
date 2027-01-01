import { NextResponse } from 'next/server';
import { z } from 'zod';
import connectDB from '@/lib/db/connect';
import { checkResetCode } from '@/lib/auth/reset-code';

const schema = z.object({
  email: z.string().email().transform((s) => s.toLowerCase()),
  code: z.string().length(6),
});

/** Time to type a new password after the code was accepted. */
const PASSWORD_MINUTES = 10;

export async function POST(req: Request) {
  try {
    const validation = schema.safeParse(await req.json().catch(() => null));
    if (!validation.success) return NextResponse.json({ success: false, message: 'Invalid data' }, { status: 400 });

    await connectDB();
    const res = await checkResetCode(validation.data.email, validation.data.code);
    if (!res.ok) return NextResponse.json({ success: false, message: res.message, ...res.flags }, { status: res.status });

    res.user.passwordResetAttempts = 0;
    res.user.passwordResetExpiry = new Date(Date.now() + PASSWORD_MINUTES * 60_000);
    await res.user.save();
    return NextResponse.json({ success: true, message: 'Code verified! Now set a new password.', verified: true });
  } catch (error) {
    console.error('❌ Verify reset code error:', error);
    return NextResponse.json({ success: false, message: 'Verification failed' }, { status: 500 });
  }
}
