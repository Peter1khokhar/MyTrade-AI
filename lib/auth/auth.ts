import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/db/connect';
import User from '@/lib/db/models/User';
import { hit, ipOf, isOver } from './rate-limit';
import { authConfig } from './auth.config';

/** The code reaches the login page, which shows the matching text from LOGIN_ERRORS. */
class LoginError extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

const WINDOW = 15 * 60;

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    // ═══════════════════════════════════════════════════════════
    // 🔵 Google OAuth Provider
    // ═══════════════════════════════════════════════════════════
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      allowDangerousEmailAccountLinking: true,
    }),

    // ═══════════════════════════════════════════════════════════
    // 🔐 Credentials Provider (Email + Password)
    // ═══════════════════════════════════════════════════════════
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, request) {
        if (typeof credentials?.email !== 'string' || typeof credentials?.password !== 'string' || !credentials.email || !credentials.password) {
          throw new LoginError('missing');
        }
        const email = credentials.email.trim().toLowerCase();
        const from = `login:${email}:${ipOf(request)}`;

        await connectDB();

        // Wrong tries count per address and network, and more loosely per address alone.
        if ((await isOver(from, 8, WINDOW)) || (await isOver(`login:${email}`, 40, WINDOW))) throw new LoginError('locked');

        const user = await User.findOne({
          email,
        }).select('+password');

        if (!user) {
          throw new LoginError('no_account');
        }

        // User created via Google - no password
        if (!user.password) {
          throw new LoginError('google');
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.password
        );

        if (!isPasswordValid) {
          await Promise.all([hit(from, 8, WINDOW), hit(`login:${email}`, 40, WINDOW)]);
          throw new LoginError('password');
        }

         // 🆕 Check if account is active
        if (!user.isActive) {
          throw new LoginError('unverified');
        }

        // Email verification check
        if (!user.isEmailVerified) {
          throw new LoginError('unverified');
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          image: user.image,
        };
      },
    }),
  ],
  callbacks: {
    // ═══════════════════════════════════════════════════════════
    // 🔵 signIn callback - Google user create/update
    // ═══════════════════════════════════════════════════════════
async signIn({ user, account }) {
  if (account?.provider === 'google') {
    try {
      await connectDB();

      // ⚠️ Email check - required
      const email = user.email?.toLowerCase();
      if (!email) {
        console.error('❌ Google sign-in: no email');
        return false;
      }

      // Check existing user
      const existingUser = await User.findOne({ email });

      if (existingUser) {
        // Someone else may have signed up with this address and never proved it is theirs:
        // their password must not open the real owner's account.
        if (!existingUser.isEmailVerified) await User.updateOne({ _id: existingUser._id }, { $unset: { password: 1 } });
        // Update existing user
        existingUser.image = user.image || existingUser.image || undefined;
        existingUser.isEmailVerified = true;
        existingUser.isActive = true;
        if (
          !existingUser.provider ||
          existingUser.provider === 'credentials'
        ) {
          existingUser.provider = existingUser.password
            ? 'credentials'
            : 'google';
        }
        await existingUser.save();
        user.id = (existingUser as any)._id.toString();
        console.log('✅ Google sign-in: existing user', email);
      } else {
        // Create new user
        const newUser: any = await User.create({
          name: user.name || 'Google User',
          email,
          image: user.image || undefined,
          provider: 'google',
          isEmailVerified: true,
          isActive: true,
          plan: 'free',
          watchlist: ['EURUSD', 'GBPUSD', 'XAUTUSD'],
        });
        user.id = newUser._id.toString();
        console.log('✅ New user via Google:', email);
      }

      return true;
    } catch (error) {
      console.error('❌ Google sign-in error:', error);
      return false;
    }
  }

  return true;
},

    // ═══════════════════════════════════════════════════════════
    // 🎫 JWT callback
    // ═══════════════════════════════════════════════════════════
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
        token.picture = user.image;
      }
      if (account?.provider) {
        token.provider = account.provider;
      }
      return token;
    },

    // ═══════════════════════════════════════════════════════════
    // 📦 Session callback
    // ═══════════════════════════════════════════════════════════
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        if (token.picture) {
          session.user.image = token.picture as string;
        }
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
});