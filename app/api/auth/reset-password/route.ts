import { NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/db/connect';
import { checkResetCode } from '@/lib/auth/reset-code';

const schema = z.object({
  email: z.string().email().transform((s) => s.toLowerCase()),
  code: z.string({ error: 'Please enter your reset code again' }).length(6, 'Please enter your reset code again'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters'),
});

/** The code is needed again here: an email address alone must never be enough to change a password. */
export async function POST(req: Request) {
  try {
    const validation = schema.safeParse(await req.json().catch(() => null));
    if (!validation.success) return NextResponse.json({ success: false, message: validation.error.issues[0].message }, { status: 400 });

    const { email, code, newPassword } = validation.data;
    await connectDB();
    const res = await checkResetCode(email, code);
    if (!res.ok) return NextResponse.json({ success: false, message: res.message, ...res.flags }, { status: res.status });

    const { user } = res;
    user.password = await bcrypt.hash(newPassword, 12);
    user.passwordResetCode = undefined;
    user.passwordResetExpiry = undefined;
    user.passwordResetAttempts = 0;
    user.passwordResetVerified = false;
    user.lastPasswordResetSentAt = undefined;
    await user.save();

    return NextResponse.json({ success: true, message: 'Password reset successfully! Please log in.' });
  } catch (error) {
    console.error('❌ Reset password error:', error);
    return NextResponse.json({ success: false, message: 'Password reset failed' }, { status: 500 });
  }
}
