'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Bell, Calendar, CheckCircle2, CreditCard, Crown, ExternalLink, Hash, Link2, Loader2, LogOut, Mail, MapPin, Send, Settings, ShieldCheck, Star, Target, X, Zap } from 'lucide-react';
import { signOut } from 'next-auth/react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Loading, Row, Section, Stat } from '@/components/ui/kit';
import { PAYMENTS_ENABLED } from '@/lib/payment/enabled';
import { cn } from '@/lib/utils';


interface UserData {
  id: string;
  name: string;
  email: string;
  image?: string;
  plan: 'free' | 'free_trial' | 'weekly' | 'monthly' | 'special';
  planExpiry?: string;
  isSpecial: boolean;
  specialNote?: string;
  watchlist: string[];
  createdAt: string;
  lastActiveAt: string;
  totalSpent: number;
  telegramConnected: boolean;
  telegramUsername?: string;
}

const outline = 'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-secondary px-5 text-sm font-medium transition-colors hover:border-primary/50 disabled:opacity-60';

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [signalCount, setSignalCount] = useState(0);

  useEffect(() => {
    fetchUser();
    fetchSignalCount();
  }, []);

  const fetchUser = async () => {
    try {
      const res = await fetch('/api/user');
      const data = await res.json();
      if (data.success) setUser(data.user);
    } catch (error) {
      console.error('Failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSignalCount = async () => {
    try {
      const res = await fetch('/api/signals?limit=1');
      const data = await res.json();
      if (data.success) setSignalCount(data.total || 0);
    } catch (error) {
      console.error('Failed:', error);
    }
  };

  const handleConnectTelegram = async () => {
    setIsConnecting(true);
    try {
      const res = await fetch('/api/user/telegram');
      const data = await res.json();

      if (data.success && data.connectLink) {
        window.open(data.connectLink, '_blank');
        toast.success('Telegram opened — send /start to the bot.');
        setTimeout(fetchUser, 5000);
      } else {
        toast.error('Failed to get connect link');
      }
    } catch (error) {
      toast.error('Failed');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnectTelegram = async () => {
    if (!confirm('Disconnect Telegram?')) return;

    setIsDisconnecting(true);
    try {
      const res = await fetch('/api/user/telegram', { method: 'DELETE' });
      const data = await res.json();

      if (data.success) {
        toast.success('Telegram disconnected');
        fetchUser();
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error('Failed');
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleLogout = async () => {
    await signOut({ redirect: false });
    router.push('/login');
    router.refresh();
  };

  if (isLoading || !user) {
    return <Loading />;
  }

  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const isPro = ['weekly', 'monthly'].includes(user.plan);
  const isSpecial = user.isSpecial || false;
  const isExpired = user.planExpiry && new Date(user.planExpiry) < new Date();

  const daysRemaining = user.planExpiry
    ? Math.max(
        0,
        Math.ceil(
          (new Date(user.planExpiry).getTime() - Date.now()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : 0;

  const getPlanBadge = () => {
    if (user.isSpecial) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary">
          <Star className="w-3 h-3" fill="currentColor" />
          Special
        </span>
      );
    }
    if (isPro && !isExpired) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary">
          <Crown className="w-3 h-3" />
          {user.plan === 'weekly' ? 'Weekly Pro' : 'Monthly Pro'}
        </span>
      );
    }
    if (isExpired) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-short/15 px-2.5 py-0.5 text-xs font-medium text-short">
          Expired
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
        Free
      </span>
    );
  };

  return (
    <div className="space-y-5">
      <section className="panel glow-edge p-5 lg:p-7" aria-label="Your profile">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-4 lg:gap-5">
            <Avatar className="size-16 shrink-0 ring-2 ring-primary/50 ring-offset-4 ring-offset-card lg:size-20">
              {user.image ? (
                <AvatarImage src={user.image} alt={user.name} />
              ) : (
                <AvatarFallback className="bg-primary/15 text-xl font-semibold text-primary">{initials}</AvatarFallback>
              )}
            </Avatar>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold">{user.name}</h1>
                {getPlanBadge()}
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">{isSpecial ? 'Lifetime Member' : isPro ? 'Pro Trader' : 'Free Trader'}</p>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                <span className="flex min-w-0 items-center gap-2"><Mail className="size-4 shrink-0 text-primary" aria-hidden /> <span className="truncate">{user.email}</span></span>
                <span className="flex items-center gap-2">
                  <Calendar className="size-4 text-primary" aria-hidden /> Joined {new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                </span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/settings" className="btn-primary h-11 flex-1 px-5"><Settings className="size-4" /> Edit profile</Link>
            <button type="button" onClick={handleLogout} className={cn(outline, 'flex-1')}><LogOut className="size-4" /> Sign out</button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Stat label="Total signals" value={signalCount} icon={Zap} />
        <Stat label="Watchlist" value={user.watchlist.length} icon={Target} />
        <Stat label="Days left" value={user.isSpecial ? '∞' : daysRemaining} icon={Calendar} />
        <Stat label="Total spent" value={`₹${user.totalSpent}`} icon={CreditCard} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Section title="Telegram" text="Get instant signals on your phone" icon={Send}>
            <div className={cn('flex items-center gap-3 rounded-xl border p-4', user.telegramConnected ? 'border-long/30 bg-long/10' : 'border-border bg-secondary/60')}>
              <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', user.telegramConnected ? 'bg-long/20 text-long' : 'bg-primary/15 text-primary')} aria-hidden>
                {user.telegramConnected ? <CheckCircle2 className="size-5" /> : <Send className="size-5" />}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{user.telegramConnected ? 'Connected' : 'Not connected'}</p>
                <p className="text-sm text-muted-foreground">
                  {user.telegramConnected
                    ? user.telegramUsername
                      ? `@${user.telegramUsername}`
                      : 'You will receive signals on Telegram'
                    : 'Connect to receive instant trading signals on your phone. Free.'}
                </p>
              </div>
            </div>
            {user.telegramConnected ? (
              <div className="mt-4 flex gap-2">
                <Link href="/notifications" className={cn(outline, 'flex-1')}><Bell className="size-4" /> View signals</Link>
                <button type="button" onClick={handleDisconnectTelegram} disabled={isDisconnecting} className={cn(outline, 'flex-1 text-short')}>
                  {isDisconnecting ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />} Disconnect
                </button>
              </div>
            ) : (
              <>
                <button type="button" onClick={handleConnectTelegram} disabled={isConnecting} className="btn-primary mt-4 h-11 w-full">
                  {isConnecting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  {isConnecting ? 'Opening Telegram…' : 'Connect Telegram'}
                  {!isConnecting && <ExternalLink className="size-3.5" />}
                </button>
                <p className="mt-3 text-center text-xs text-muted-foreground">
                  Telegram will open. Send <code className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-primary">/start</code> to the bot.
                </p>
              </>
            )}
          </Section>

          <Section title="Account information" icon={ShieldCheck}>
            <Row label={<><Hash className="size-4" aria-hidden /> Account ID</>} className="font-mono">{user.id.slice(-8).toUpperCase()}</Row>
            <Row label={<><Crown className="size-4" aria-hidden /> Plan</>} className={cn(user.isSpecial && 'text-primary', isPro && !isExpired && 'text-long', isExpired && 'text-short')}>
              {user.isSpecial ? 'Lifetime' : isPro && !isExpired ? `Active (${daysRemaining}d left)` : isExpired ? 'Expired' : 'Free'}
            </Row>
            <Row label={<><Calendar className="size-4" aria-hidden /> Member since</>}>
              {new Date(user.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </Row>
            <Row label={<><MapPin className="size-4" aria-hidden /> Last active</>}>Recently</Row>
          </Section>
        </div>

        <div className="space-y-4">
          {PAYMENTS_ENABLED && !user.isSpecial && !isPro && (
            <Section title="Upgrade to Pro" text="See what the paid plan includes." icon={Crown} className="glow-edge">
              <Link href="/pricing" className="btn-primary h-11 w-full">View plans</Link>
            </Section>
          )}

          <Section title="Watchlist" icon={Star}>
            <div className="flex flex-wrap gap-2">
              {user.watchlist.map((pair) => (
                <Link key={pair} href={`/markets?pair=${pair}`} className="rounded-full border border-border bg-secondary/60 px-3 py-1.5 text-xs font-medium transition-colors hover:border-primary/50 hover:bg-primary/10">{pair}</Link>
              ))}
            </div>
          </Section>

          <Section title="Quick links" icon={Link2}>
            <ul className="-mx-2 -mb-2">
              {[
                { label: 'Dashboard', href: '/dashboard' },
                { label: 'Signal history', href: '/history' },
                { label: 'AI learning', href: '/learning' },
                { label: 'Plans', href: '/pricing' },
              ].map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="group flex min-h-11 items-center justify-between rounded-xl px-3 text-sm transition-colors hover:bg-primary/10">
                    {link.label}
                    <ArrowUpRight className="size-4 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </div>
  );
}
