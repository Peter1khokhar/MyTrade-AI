'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  TrendingUp,
  TrendingDown,
  IndianRupee,
  Loader2,
  Crown,
  Star,
  Award,
  CreditCard,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const RANGES = [
  { value: '7', label: '7 Days' },
  { value: '30', label: '30 Days' },
  { value: '90', label: '90 Days' },
  { value: '365', label: '1 Year' },
];

export default function AdminRevenuePage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [range, setRange] = useState('30');

  useEffect(() => {
    setIsLoading(true);
    fetch(`/api/admin/revenue?range=${range}`)
      .then((res) => res.json())
      .then((res) => {
        if (res.success) {
          setData(res);
        }
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [range]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-5 h-5 animate-spin text-primary" strokeWidth={1.9} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-20">
        <p className="text-sm text-muted-foreground">
          Failed to load revenue data
        </p>
      </div>
    );
  }

  const maxRevenue = Math.max(...data.revenueByDay.map((d: any) => d.revenue), 1);

  return (
    <div className="space-y-5">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-start justify-between flex-wrap gap-3"
      >
        <div>
          <h1 className="text-2xl lg:text-[28px] font-semibold text-foreground flex items-center gap-2">
            Revenue Analytics
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track earnings and subscription performance
          </p>
        </div>

        {/* Range Selector */}
        <div className="flex gap-1.5">
          {RANGES.map((r) => (
            <button
              key={r.value}
              onClick={() => setRange(r.value)}
              className={cn(
                'inline-flex min-h-9 items-center rounded-full px-3 text-xs font-medium transition-colors',
                range === r.value
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Main Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Total Revenue',
            value: `₹${data.revenue.total.toLocaleString('en-IN')}`,
            change: `${data.revenue.totalPayments} payments`,
            icon: IndianRupee,
            color: 'text-primary',
            bg: 'bg-primary/10',
          },
          {
            label: 'This Month',
            value: `₹${data.revenue.thisMonth.toLocaleString('en-IN')}`,
            change: `${data.revenue.growth >= 0 ? '+' : ''}${data.revenue.growth}% vs last`,
            icon: data.revenue.growth >= 0 ? TrendingUp : TrendingDown,
            color: data.revenue.growth >= 0 ? 'text-long' : 'text-short',
            bg: data.revenue.growth >= 0 ? 'bg-long/10' : 'bg-short/10',
            growthPositive: data.revenue.growth >= 0,
          },
          {
            label: 'Active Pro',
            value: data.subscriptionStats.activeProUsers,
            change: `${data.subscriptionStats.expiredProUsers} expired`,
            icon: Crown,
            color: 'text-primary',
            bg: 'bg-primary/10',
          },
          {
            label: 'Special Users',
            value: data.subscriptionStats.specialUsers,
            change: 'Free lifetime access',
            icon: Star,
            color: 'text-primary',
            bg: 'bg-primary/10',
          },
        ].map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="panel p-5"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={cn('w-9 h-9 rounded-full flex items-center justify-center', stat.bg)}>
                  <Icon className={cn('w-4 h-4', stat.color)} strokeWidth={1.9} />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground mb-1">
                {stat.label}
              </p>
              <p className="text-2xl font-semibold tabular-nums text-foreground mb-1">
                {stat.value}
              </p>
              <p
                className={cn(
                  'text-[11px] flex items-center gap-1',
                  stat.growthPositive === true
                    ? 'text-long'
                    : stat.growthPositive === false
                    ? 'text-short'
                    : 'text-muted-foreground'
                )}
              >
                {stat.change}
              </p>
            </motion.div>
          );
        })}
      </div>

      {/* Revenue Chart */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="panel p-6"
      >
        <div className="mb-5">
          <h2 className="text-sm font-semibold text-foreground">
            Daily Revenue
          </h2>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Last {range} days
          </p>
        </div>

        {data.revenueByDay.length > 0 ? (
          <div className="flex items-end justify-between gap-1 h-44 overflow-x-auto pb-4">
            {data.revenueByDay.map((day: any, i: number) => {
              const height = (day.revenue / maxRevenue) * 100;
              const date = new Date(day.date);
              return (
                <div
                  key={day.date}
                  className="flex-1 h-full min-w-[28px] flex flex-col items-center justify-end gap-1.5"
                >
                  <div className="text-[11px] text-muted-foreground font-mono">
                    ₹{day.revenue}
                  </div>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(height * 0.7, 4)}%` }}
                    transition={{ delay: 0.3 + i * 0.02, duration: 0.4 }}
                    className="w-full rounded-t-lg rounded-b-sm bg-linear-to-t from-primary/30 to-primary"
                    style={{ minHeight: '12px' }}
                    title={`${day.date}: ₹${day.revenue}`}
                  />
                  <div className="text-[11px] text-muted-foreground">
                    {date.getDate()}/{date.getMonth() + 1}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-center text-xs text-muted-foreground py-10">
            No revenue in the last {range} days
          </p>
        )}
      </motion.div>

      {/* Revenue by Plan + Top Users */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Revenue by Plan */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="panel p-6"
        >
          <div className="flex items-center gap-2 mb-4">
            <CreditCard className="w-4 h-4 text-primary" strokeWidth={1.9} />
            <h2 className="text-sm font-semibold text-foreground">
              Revenue by Plan
            </h2>
          </div>

          <div className="space-y-3">
            {data.revenueByPlan.map((plan: any) => {
              const total = data.revenueByPlan.reduce(
                (sum: number, p: any) => sum + p.revenue,
                0
              );
              const percent = total > 0 ? (plan.revenue / total) * 100 : 0;

              return (
                <div key={plan._id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground capitalize">
                      {plan._id}
                    </span>
                    <span className="text-muted-foreground">
                      ₹{plan.revenue.toLocaleString('en-IN')} ({plan.count})
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${percent}%` }}
                      transition={{ delay: 0.4, duration: 0.6 }}
                      className={cn(
                        'h-full rounded-full',
                        plan._id === 'monthly' &&
                          'bg-primary',
                        plan._id === 'weekly' &&
                          'bg-primary'
                      )}
                    />
                  </div>
                </div>
              );
            })}
            {data.revenueByPlan.length === 0 && (
              <p className="text-center text-xs text-muted-foreground py-6">
                No revenue data yet
              </p>
            )}
          </div>
        </motion.div>

        {/* Top Paying Users */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="panel p-6"
        >
          <div className="flex items-center gap-2 mb-4">
            <Award className="w-4 h-4 text-primary" strokeWidth={1.9} />
            <h2 className="text-sm font-semibold text-foreground">
              Top Paying Users
            </h2>
          </div>

          <div className="space-y-1.5">
            {data.topPayingUsers.map((user: any, i: number) => {
              const initials = user.name
                ?.split(' ')
                .map((n: string) => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2);

              return (
                <div
                  key={user._id}
                  className="flex items-center gap-2.5 p-2 rounded-xl bg-secondary"
                >
                  <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-[11px] font-medium text-primary">
                    {i + 1}
                  </div>
                  <Avatar className="w-8 h-8 bg-primary">
                    {user.image ? (
                      <img
                        src={user.image}
                        alt={user.name}
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <AvatarFallback className="bg-transparent text-primary-foreground text-[11px]">
                        {initials}
                      </AvatarFallback>
                    )}
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">
                      {user.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {user.email}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-normal text-primary">
                      ₹{user.totalSpent.toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {user.payments} payments
                    </p>
                  </div>
                </div>
              );
            })}
            {data.topPayingUsers.length === 0 && (
              <p className="text-center text-xs text-muted-foreground py-6">
                No paying users yet
              </p>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}