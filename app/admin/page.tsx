'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users,
  Crown,
  TrendingUp,
  Zap,
  IndianRupee,
  Activity,
  Star,
  Award,
  ArrowUpRight,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Stats {
  users: {
    total: number;
    pro: number;
    special: number;
    freeTrial: number;
    newToday: number;
    newThisWeek: number;
  };
  revenue: {
    thisMonth: number;
    today: number;
    total: number;
    payments: {
      success: number;
      pending: number;
      failed: number;
    };
  };
  signals: {
    total: number;
    today: number;
    thisMonth: number;
  };
  charts: {
    revenueByDay: Array<{ date: string; revenue: number; count: number }>;
    usersByDay: Array<{ date: string; count: number }>;
  };
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/stats')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setStats(data.stats);
        }
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-5 h-5 animate-spin text-primary" strokeWidth={1.9} />
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="text-center py-20">
        <p className="text-sm text-muted-foreground">
          Failed to load stats
        </p>
      </div>
    );
  }

  const mainStats = [
    {
      title: 'Total Users',
      value: stats.users.total,
      change: `+${stats.users.newThisWeek} this week`,
      icon: Users,
      color: 'text-primary',
      bg: 'bg-primary/10',
    },
    {
      title: 'Pro Users',
      value: stats.users.pro,
      change: `${stats.users.freeTrial} free trials`,
      icon: Crown,
      color: 'text-primary',
      bg: 'bg-primary/10',
    },
    {
      title: 'Revenue (Month)',
      value: `₹${stats.revenue.thisMonth.toLocaleString('en-IN')}`,
      change: `₹${stats.revenue.today.toLocaleString('en-IN')} today`,
      icon: IndianRupee,
      color: 'text-long',
      bg: 'bg-long/10',
    },
    {
      title: 'Total Signals',
      value: stats.signals.total,
      change: `${stats.signals.today} today`,
      icon: Zap,
      color: 'text-primary',
      bg: 'bg-primary/10',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <h1 className="text-2xl lg:text-[28px] font-semibold text-foreground">
          Welcome back, Admin
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Here's what's happening with MyTrade AI today
        </p>
      </motion.div>

      {/* Main Stats - Borderless */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {mainStats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, duration: 0.3 }}
              whileHover={{ y: -2 }}
              className="panel p-5 cursor-pointer"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={cn('w-9 h-9 rounded-full flex items-center justify-center', stat.bg)}>
                  <Icon className={cn('w-4 h-4', stat.color)} strokeWidth={1.9} />
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-long" strokeWidth={1.9} />
              </div>
              <p className="text-[11px] text-muted-foreground mb-1">
                {stat.title}
              </p>
              <p className="text-2xl font-semibold tabular-nums text-foreground">
                {stat.value}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">
                {stat.change}
              </p>
            </motion.div>
          );
        })}
      </div>

      {/* Secondary Stats - Compact */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Special Users', value: stats.users.special, icon: Star },
          { label: 'Success Payments', value: stats.revenue.payments.success, icon: Award },
          { label: 'Active Signals', value: stats.signals.thisMonth, icon: Activity },
          { label: 'Total Revenue', value: `₹${stats.revenue.total.toLocaleString('en-IN')}`, icon: TrendingUp },
        ].map((item, i) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.05, duration: 0.3 }}
              className="panel p-3.5"
            >
              <div className="flex items-center gap-2.5">
                <Icon className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.9} />
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">
                    {item.label}
                  </p>
                  <p className="text-base font-semibold tabular-nums text-foreground">
                    {item.value}
                  </p>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Revenue Chart */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.3 }}
        className="panel p-6"
      >
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Revenue (Last 7 Days)
            </h2>
            <p className="text-[11px] text-muted-foreground mt-1">
              Daily revenue from successful payments
            </p>
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold tabular-nums text-primary">
              ₹{stats.charts.revenueByDay.reduce((sum, d) => sum + d.revenue, 0).toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-muted-foreground">
              7-day total
            </p>
          </div>
        </div>

        <div className="flex items-end justify-between gap-3 h-32">
          {stats.charts.revenueByDay.length > 0 ? (
            stats.charts.revenueByDay.map((day, i) => {
              const maxRevenue = Math.max(...stats.charts.revenueByDay.map((d) => d.revenue), 1);
              const height = (day.revenue / maxRevenue) * 100;

              return (
                <div key={i} className="flex-1 h-full flex flex-col items-center justify-end gap-2">
                  <div className="text-[11px] text-muted-foreground font-mono">
                    ₹{day.revenue}
                  </div>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(height * 0.7, 4)}%` }}
                    transition={{ delay: 0.5 + i * 0.05, duration: 0.4 }}
                    className="w-full rounded-t-lg rounded-b-sm bg-linear-to-t from-primary/30 to-primary"
                    style={{ minHeight: '16px' }}
                  />
                  <div className="text-[11px] text-muted-foreground">
                    {day.date.split('-').slice(2).join('/')}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
              No revenue data yet
            </div>
          )}
        </div>
      </motion.div>

      {/* Users Growth Chart */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, duration: 0.3 }}
        className="panel p-6"
      >
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              New Users (Last 7 Days)
            </h2>
            <p className="text-[11px] text-muted-foreground mt-1">
              Daily user signups
            </p>
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold tabular-nums text-primary">
              {stats.charts.usersByDay.reduce((sum, d) => sum + d.count, 0)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              7-day total
            </p>
          </div>
        </div>

        <div className="flex items-end justify-between gap-3 h-32">
          {stats.charts.usersByDay.length > 0 ? (
            stats.charts.usersByDay.map((day, i) => {
              const maxCount = Math.max(...stats.charts.usersByDay.map((d) => d.count), 1);
              const height = (day.count / maxCount) * 100;

              return (
                <div key={i} className="flex-1 h-full flex flex-col items-center justify-end gap-2">
                  <div className="text-[11px] text-muted-foreground font-mono">
                    {day.count}
                  </div>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(height * 0.7, 4)}%` }}
                    transition={{ delay: 0.6 + i * 0.05, duration: 0.4 }}
                    className="w-full rounded-t-lg rounded-b-sm bg-linear-to-t from-primary/30 to-primary"
                    style={{ minHeight: '16px' }}
                  />
                  <div className="text-[11px] text-muted-foreground">
                    {day.date.split('-').slice(2).join('/')}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
              No users in the last 7 days
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}