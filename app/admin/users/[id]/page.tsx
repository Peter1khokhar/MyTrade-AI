'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  Mail,
  Calendar,
  Crown,
  Star,
  Zap,
  TrendingUp,
  IndianRupee,
  Activity,
  Target,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export default function AdminUserDetailPage() {
  const params = useParams();
  const router = useRouter();
  const userId = params.id as string;

  const [user, setUser] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const fetchUser = async () => {
    try {
      const res = await fetch(`/api/admin/users/${userId}`);
      const data = await res.json();

      if (data.success) {
        setUser(data.user);
        setPayments(data.payments);
        setSubscriptions(data.subscriptions);
        setStats(data.stats);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      console.error('Failed to fetch user:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (userId) fetchUser();
  }, [userId]);

  const handleAction = async (action: string, extra?: any) => {
    if (
      action === 'delete' &&
      !confirm('Are you sure you want to delete this user?')
    ) {
      return;
    }

    setIsActionLoading(true);
    try {
      if (action === 'delete') {
        const res = await fetch(`/api/admin/users/${userId}`, {
          method: 'DELETE',
        });
        const data = await res.json();

        if (data.success) {
          toast.success(data.message);
          setTimeout(() => router.push('/admin/users'), 1500);
        } else {
          toast.error(data.message);
        }
      } else {
        const res = await fetch(`/api/admin/users/${userId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, ...extra }),
        });
        const data = await res.json();

        if (data.success) {
          toast.success(data.message);
          fetchUser();
        } else {
          toast.error(data.message);
        }
      }
    } catch (error) {
      toast.error('Action failed');
    } finally {
      setIsActionLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-5 h-5 animate-spin text-primary" strokeWidth={1.9} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="text-center py-20">
        <AlertCircle className="w-10 h-10 text-short mx-auto mb-3" strokeWidth={1.9} />
        <p className="text-sm text-muted-foreground">
          User not found
        </p>
      </div>
    );
  }

  const initials = user.name
    ?.split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const isPro = ['weekly', 'monthly'].includes(user.plan);
  const isSpecial = user.isSpecial;
  const isExpired = user.planExpiry && new Date(user.planExpiry) < new Date();

  return (
    <div className="space-y-5">
      {/* Back Button */}
      <button
        onClick={() => router.push('/admin/users')}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.9} />
        Back to Users
      </button>

      {/* User Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="panel p-6"
      >
        <div className="flex items-start gap-5 flex-wrap">
          {/* Avatar */}
          <Avatar
            className={cn(
              'w-16 h-16',
              isSpecial
                ? 'bg-primary text-primary-foreground'
                : isPro
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary text-foreground'
            )}
          >
            {user.image ? (
              <img
                src={user.image}
                alt={user.name}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <AvatarFallback className="bg-transparent text-current text-xl">
                {initials}
              </AvatarFallback>
            )}
          </Avatar>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <h1 className="text-2xl lg:text-[28px] font-semibold text-foreground">
                {user.name}
              </h1>
              {isSpecial && (
                <Badge className="bg-primary/10 text-primary border-0 text-[11px]">
                  <Star className="w-3 h-3 mr-1" strokeWidth={1.9} />
                  Special
                </Badge>
              )}
              {isPro && !isExpired && !isSpecial && (
                <Badge className="bg-primary/10 text-primary border-0 text-[11px]">
                  <Crown className="w-3 h-3 mr-1" strokeWidth={1.9} />
                  {user.plan === 'weekly' ? 'Weekly Pro' : 'Monthly Pro'}
                </Badge>
              )}
              {isExpired && (
                <Badge className="bg-short/10 text-short border-0 text-[11px]">
                  Expired
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
              <div className="flex items-center gap-1.5">
                <Mail className="w-3 h-3" strokeWidth={1.9} />
                <span>{user.email}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3 h-3" strokeWidth={1.9} />
                <span>
                  Joined {new Date(user.createdAt).toLocaleDateString('en-IN')}
                </span>
              </div>
            </div>

            {isSpecial && user.specialNote && (
              <div className="mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 rounded-xl">
                <Sparkles className="w-3 h-3 text-primary" strokeWidth={1.9} />
                <span className="text-[11px] text-primary">
                  {user.specialNote}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-wrap gap-2">
          {!isSpecial ? (
            <Button
              onClick={() =>
                handleAction('make-special', { specialNote: 'Friend' })
              }
              disabled={isActionLoading}
              className="h-9 px-4 text-xs bg-primary hover:brightness-110 text-primary-foreground rounded-full"
            >
              <Star className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.9} />
              Make Special
            </Button>
          ) : (
            <Button
              onClick={() => handleAction('remove-special')}
              disabled={isActionLoading}
              variant="outline"
              className="h-9 px-4 text-xs bg-secondary border-0 text-foreground hover:bg-primary/10 rounded-full"
            >
              Remove Special
            </Button>
          )}

          <Button
            onClick={() =>
              handleAction('manual-upgrade', {
                planId: 'monthly',
                durationDays: 30,
              })
            }
            disabled={isActionLoading}
            className="h-9 px-4 text-xs bg-primary hover:bg-primary/90 text-primary-foreground rounded-full"
          >
            <Crown className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.9} />
            Upgrade 30d
          </Button>

          <Button
            onClick={() => handleAction('delete')}
            disabled={isActionLoading}
            variant="outline"
            className="h-9 px-4 text-xs bg-short/10 border-0 text-short hover:bg-short/20 rounded-full"
          >
            <Trash2 className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.9} />
            Delete
          </Button>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Total Signals',
            value: stats?.totalSignals || 0,
            icon: Zap,
            color: 'text-primary',
            bg: 'bg-primary/10',
          },
          {
            label: 'Avg Confidence',
            value: `${stats?.avgConfidence || 0}%`,
            icon: Target,
            color: 'text-long',
            bg: 'bg-long/10',
          },
          {
            label: 'Favourite Pair',
            value: stats?.favouritePair || 'N/A',
            icon: TrendingUp,
            color: 'text-primary',
            bg: 'bg-primary/10',
          },
          {
            label: 'Total Spent',
            value: `₹${user.totalSpent || 0}`,
            icon: IndianRupee,
            color: 'text-primary',
            bg: 'bg-primary/10',
          },
        ].map((item, i) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="panel p-4"
            >
              <div className="flex items-center gap-2.5 mb-3">
                <div className={cn('w-9 h-9 rounded-full flex items-center justify-center', item.bg)}>
                  <Icon className={cn('w-3.5 h-3.5', item.color)} strokeWidth={1.9} />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {item.label}
                </p>
              </div>
              <p className="text-lg font-semibold tabular-nums text-foreground">
                {item.value}
              </p>
            </motion.div>
          );
        })}
      </div>

      {/* Payment History */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="panel p-5"
      >
        <div className="flex items-center gap-2 mb-4">
          <IndianRupee className="w-4 h-4 text-primary" strokeWidth={1.9} />
          <h2 className="text-sm font-semibold text-foreground">
            Payment History
          </h2>
        </div>

        {payments.length > 0 ? (
          <div className="space-y-1.5">
            {payments.map((payment) => (
              <div
                key={payment._id}
                className="flex items-center justify-between p-3 rounded-xl bg-secondary"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'w-9 h-9 rounded-full flex items-center justify-center',
                      payment.status === 'success' && 'bg-long/10',
                      payment.status === 'pending' && 'bg-warning/10',
                      payment.status === 'failed' && 'bg-short/10'
                    )}
                  >
                    {payment.status === 'success' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-long" strokeWidth={1.9} />
                    )}
                    {payment.status === 'pending' && (
                      <Loader2 className="w-3.5 h-3.5 text-warning" strokeWidth={1.9} />
                    )}
                    {payment.status === 'failed' && (
                      <AlertCircle className="w-3.5 h-3.5 text-short" strokeWidth={1.9} />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      ₹{payment.amount} • {payment.planType}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(payment.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
                <Badge
                  className={cn(
                    'border-0 text-[11px]',
                    payment.status === 'success' && 'bg-long/10 text-long',
                    payment.status === 'pending' && 'bg-warning/10 text-warning',
                    payment.status === 'failed' && 'bg-short/10 text-short'
                  )}
                >
                  {payment.status}
                </Badge>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center text-xs text-muted-foreground py-8">
            No payments yet
          </p>
        )}
      </motion.div>

      {/* Subscription History */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="panel p-5"
      >
        <div className="flex items-center gap-2 mb-4">
          <Activity className="w-4 h-4 text-primary" strokeWidth={1.9} />
          <h2 className="text-sm font-semibold text-foreground">
            Subscription History
          </h2>
        </div>

        {subscriptions.length > 0 ? (
          <div className="space-y-1.5">
            {subscriptions.map((sub) => (
              <div
                key={sub._id}
                className="flex items-center justify-between p-3 rounded-xl bg-secondary"
              >
                <div>
                  <p className="text-sm font-semibold text-foreground capitalize">
                    {sub.plan} Plan
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {new Date(sub.startDate).toLocaleDateString('en-IN')} →{' '}
                    {new Date(sub.endDate).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <div className="text-right">
                  <Badge
                    className={cn(
                      'border-0 text-[11px]',
                      sub.status === 'active' && 'bg-long/10 text-long',
                      sub.status === 'expired' && 'bg-short/10 text-short',
                      sub.status === 'pending' && 'bg-warning/10 text-warning'
                    )}
                  >
                    {sub.status}
                  </Badge>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    ₹{sub.amount} • {sub.source}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center text-xs text-muted-foreground py-8">
            No subscriptions yet
          </p>
        )}
      </motion.div>
    </div>
  );
}