'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { GoogleButton } from '@/components/auth/google-button';
import { AlertCircle, Loader2, LogIn, CheckCircle2 } from 'lucide-react';
import { Suspense } from 'react';
import { SuccessAnimation } from '@/components/ui/success-animation';

const LOGIN_ERRORS: Record<string, string> = {
  missing: 'Email and password are required.',
  no_account: 'No account found with this email.',
  google: 'This account uses Google sign-in. Please continue with Google.',
  password: 'Incorrect password.',
  locked: 'Too many wrong tries. Please wait 15 minutes, or reset your password.',
  unverified: 'Please verify your email first.',
};

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const verified = searchParams.get('verified') === 'true';
  const reset = searchParams.get('reset') === 'true';

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showWelcome, setShowWelcome] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    setError('');
  };

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setIsLoading(true);
      setError('');

      try {
        const result = await signIn('credentials', {
          email: formData.email,
          password: formData.password,
          redirect: false,
        });

        if (result?.error) {
          setError(LOGIN_ERRORS[result.code ?? ''] ?? 'Sign-in did not work. Please try again.');
          setIsLoading(false);
          return;
        }

        // Show welcome animation
        setShowWelcome(true);
        setTimeout(() => {
          router.push('/dashboard');
          router.refresh();
        }, 800);
        
      } catch (err) {
        setError('Something went wrong, try again');
        setIsLoading(false);
      }
    };

  return (
    <>
    {/* Welcome Animation */}
    <SuccessAnimation
      show={showWelcome}
      message="Welcome back!"
    />
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
    >
      <Card className="glow-edge [--card-spacing:--spacing(6)]">
        <CardHeader className="space-y-1">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.1, type: 'spring', stiffness: 200 }}
            className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-primary/15 text-primary shadow-[0_0_40px_color-mix(in_srgb,var(--primary)_30%,transparent)]"
          >
            <LogIn className="size-6" />
          </motion.div>
          <CardTitle className="text-2xl font-semibold text-foreground text-center">
            Welcome Back
          </CardTitle>
          <CardDescription className="text-muted-foreground text-center">
            Login to your account
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {/* Verified success message */}
            {verified && (
  <motion.div
    initial={{ opacity: 0, x: -10 }}
    animate={{ opacity: 1, x: 0 }}
    className="flex items-center gap-2 p-3 bg-long/10 border border-long/30 rounded-xl text-sm [&>svg]:text-long"
  >
    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
    <span>Email verified! You can log in now.</span>
  </motion.div>
)}

{reset && (
  <motion.div
    initial={{ opacity: 0, x: -10 }}
    animate={{ opacity: 1, x: 0 }}
    className="flex items-center gap-2 p-3 bg-long/10 border border-long/30 rounded-xl text-sm [&>svg]:text-long"
  >
    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
    <span>Password reset! Log in with your new password.</span>
  </motion.div>
)}

            {/* Error Alert */}
            {error && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-2 p-3 bg-short/10 border border-short/30 rounded-xl text-sm [&>svg]:text-short"
              >
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}

            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-foreground">
                Email
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="peter@example.com"
                value={formData.email}
                onChange={handleChange}
                required
                disabled={isLoading}
                className="h-11"
              />
            </div>

            {/* Password */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-foreground">
                  Password
                </Label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-primary hover:text-primary hover:underline"
                >
                  Forgot?
                </Link>
              </div>
              <Input
                id="password"
                name="password"
                type="password"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                required
                disabled={isLoading}
                className="h-11"
              />
            </div>
          </CardContent>

          <CardFooter className="flex flex-col border-0 bg-transparent gap-4">
            {/* Google Button */}
            <GoogleButton mode="login" />

            {/* OR Divider */}
            <div className="relative w-full">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border"></div>
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="rounded-full bg-card px-3 text-muted-foreground">
                  OR
                </span>
              </div>
            </div>

            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full"
            >
              <Button
                type="submit"
                className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Logging in...
                  </>
                ) : (
                  'Login'
                )}
              </Button>
            </motion.div>

            <p className="text-sm text-center text-muted-foreground">
              Don't have an account?{' '}
              <Link
                href="/register"
                className="text-primary hover:text-primary font-semibold hover:underline"
              >
                Register
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </motion.div>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}