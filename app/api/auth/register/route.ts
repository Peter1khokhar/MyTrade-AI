import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import connectDB from '@/lib/db/connect';
import { DAY, hit, ipOf } from '@/lib/auth/rate-limit';
import User from '@/lib/db/models/User';
import { generateOTP, hashOTP } from '@/lib/auth/otp';
import { resend, EMAIL_FROM, EMAIL_FAILED_USER_MESSAGE } from '@/lib/email/resend';
import { generateOTPEmailHTML } from '@/lib/email/templates/otp-email';

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(50),
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const OTP_EXPIRY_MINUTES = 10;

export async function POST(req: Request) {
  try {
    console.log('📝 Register request received');

    const body = await req.json();
    const validation = registerSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: validation.error.issues[0].message },
        { status: 400 }
      );
    }

    const { name, email, password } = validation.data;

    await connectDB();
    if (!(await hit(`register:${email.toLowerCase()}`, 5, DAY)) || !(await hit(`register-ip:${ipOf(req)}`, 20, DAY)))
      return NextResponse.json({ success: false, message: 'Too many sign-ups today. Please try again tomorrow.' }, { status: 429 });

    const existingUser = await User.findOne({ email: email.toLowerCase() });

    if (existingUser) {
      if (existingUser.isEmailVerified) {
        return NextResponse.json(
          { success: false, message: 'This email is already registered' },
          { status: 409 }
        );
      }
      // Existing unverified user - allow re-register (will overwrite)
      console.log('⚠️ Unverified user exists, updating...');
    }

    // 🔐 Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // 🔢 Generate OTP
    const otp = generateOTP();
    const hashedOTP = hashOTP(otp);

    // 💾 Create or update user
    let user;
    if (existingUser) {
      existingUser.name = name;
      existingUser.password = hashedPassword;
      existingUser.emailVerificationCode = hashedOTP;
      existingUser.emailVerificationExpiry = new Date(
        Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000
      );
      existingUser.lastVerificationSentAt = new Date();
      existingUser.emailVerificationAttempts = 0;
      await existingUser.save();
      user = existingUser;
    } else {
      user = await User.create({
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
        plan: 'free',
        watchlist: ['EURUSD', 'GBPUSD', 'XAUTUSD'],
        isActive: false,
        isEmailVerified: false,
        emailVerificationCode: hashedOTP,
        emailVerificationExpiry: new Date(
          Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000
        ),
        lastVerificationSentAt: new Date(),
        emailVerificationAttempts: 0,
      });
    }

    console.log(`✅ User saved (unverified): ${user.email}`);

    // 📧 Send verification email
    const { error: emailError } = await resend.emails.send({
      from: EMAIL_FROM,
      to: email,
      subject: 'Verify your MyTrade AI account',
      html: generateOTPEmailHTML({
        name: user.name,
        otp,
        expiresInMinutes: OTP_EXPIRY_MINUTES,
      }),
    });

    if (emailError) {
      console.error(`❌ Verification email to ${user.email} failed: ${emailError.message}`);
      if (process.env.NODE_ENV !== 'production') {
        console.log(`🔧 [dev only] OTP for ${user.email}: ${otp}`);
      }
      // Don't make the user wait out the resend cooldown for an email that never went out.
      user.lastVerificationSentAt = undefined;
      await user.save();
      return NextResponse.json({
        success: true,
        message: EMAIL_FAILED_USER_MESSAGE,
        requiresVerification: true,
        email: email.toLowerCase(),
        emailWarning: true,
      });
    }

    console.log(`📧 Verification email sent to ${email}`);

    return NextResponse.json(
      {
        success: true,
        message: '🎉 Account created! Check your email for verification code.',
        requiresVerification: true,
        email: email.toLowerCase(),
        expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error('❌ Register error:', error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Registration failed',
      },
      { status: 500 }
    );
  }
}