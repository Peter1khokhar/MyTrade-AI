import User, { type IUser } from '@/lib/db/models/User';
import { hashOTP, verifyOTP } from '@/lib/auth/otp';

const MAX_ATTEMPTS = 5;

type Result = { ok: true; user: IUser } | { ok: false; status: number; message: string; flags?: Record<string, unknown> };

/** Checks a password reset code. Used when the code is typed and again when the new password is saved. */
export async function checkResetCode(email: string, code: string): Promise<Result> {
  // Counting the try first, in one step, means many requests at once cannot get more than five guesses.
  const user = await User.findOneAndUpdate(
    { email, passwordResetCode: { $exists: true, $ne: null }, passwordResetAttempts: { $lt: MAX_ATTEMPTS } },
    { $inc: { passwordResetAttempts: 1 } },
    { returnDocument: 'after' }
  ).select('+passwordResetCode +passwordResetExpiry');

  if (!user) {
    const locked = await User.exists({ email, passwordResetAttempts: { $gte: MAX_ATTEMPTS } });
    return locked
      ? { ok: false, status: 429, message: 'Too many failed attempts. Request new code.', flags: { tooManyAttempts: true } }
      : { ok: false, status: 400, message: 'Invalid or expired code' };
  }
  if (!user.passwordResetExpiry || new Date() > user.passwordResetExpiry)
    return { ok: false, status: 410, message: 'Code expired. Request new code.', flags: { expired: true } };
  if (!verifyOTP(code, user.passwordResetCode ?? hashOTP(''))) {
    const left = MAX_ATTEMPTS - user.passwordResetAttempts;
    return { ok: false, status: 400, message: `Invalid code. ${left} attempt${left === 1 ? '' : 's'} remaining.`, flags: { remainingAttempts: left } };
  }
  return { ok: true, user };
}
