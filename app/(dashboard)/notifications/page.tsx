'use client';

import { useEffect } from 'react';
import { ArrowDownRight, ArrowUpRight, Bell, BellOff, CheckCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Empty, Loading, PageHeader } from '@/components/ui/kit';
import { useNotifications } from '@/lib/context/notification-context';
import { cn } from '@/lib/utils';


interface Notification {
  _id: string;
  type: string;
  title: string;
  message: string;
  pair?: string;
  signal?: 'BUY' | 'SELL' | 'HOLD';
  confidence?: number;
  entryPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  timeframe?: string;
  strategy?: string;
  reason?: string;
  confluenceScore?: string;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    isLoading,
    refresh,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

 useEffect(() => {
  refresh();
  
  // Mark all as read when page opens
  const markAll = async () => {
    if (unreadCount > 0) {
      await markAllAsRead();
    }
  };
  
  // Small delay to show unread state briefly
  const timer = setTimeout(markAll, 100);
  
  return () => clearTimeout(timer);
}, []);

  const clearAll = async () => {
    if (!confirm('Clear all notifications?')) return;

    try {
      await fetch('/api/notifications', { method: 'DELETE' });
      await refresh();
      toast.success('All cleared');
    } catch (error) {
      toast.error('Failed');
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return date.toLocaleDateString('en-IN');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            Notifications
            {unreadCount > 0 && <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">{unreadCount} new</span>}
          </span>
        }
        text="Signals and alerts from the AI scanner"
        action={
          notifications.length > 0 && (
            <div className="flex gap-2">
              {unreadCount > 0 && (
                <button type="button" onClick={markAllAsRead} className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-secondary px-4 text-sm font-medium transition-colors hover:border-primary/50">
                  <CheckCheck className="size-4 text-primary" /> Mark all read
                </button>
              )}
              <button type="button" onClick={clearAll} className="inline-flex h-10 items-center gap-2 rounded-full border border-short/30 bg-short/10 px-4 text-sm font-medium text-short transition-colors hover:bg-short/20">
                <Trash2 className="size-4" /> Clear all
              </button>
            </div>
          )
        }
      />

      {isLoading && <Loading />}

      {!isLoading && notifications.length === 0 && <Empty icon={BellOff} title="No notifications yet" text="When the scanner finds a strong setup, you'll see it here." />}

      {!isLoading && notifications.length > 0 && (
        <ul className="grid gap-3 xl:grid-cols-2">
          {notifications.map((n: Notification) => {
            // Closed trades carry their result in the title, signals their side.
            const good = n.signal === 'BUY' || / WIN\b/.test(n.title);
            const bad = n.signal === 'SELL' || / LOSS\b/.test(n.title);
            const Icon = good ? ArrowUpRight : bad ? ArrowDownRight : Bell;
            return (
              <li key={n._id} onClick={() => !n.isRead && markAsRead(n._id)} className={cn('panel p-4', !n.isRead && 'glow-edge cursor-pointer')}>
                <div className="flex items-start gap-3">
                  <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', good ? 'bg-long/15 text-long' : bad ? 'bg-short/15 text-short' : 'bg-primary/15 text-primary')} aria-hidden>
                    <Icon className="size-5" strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-sm font-semibold">{n.title}</h2>
                      <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                        {formatTime(n.createdAt)}
                        {!n.isRead && <span className="size-2 rounded-full bg-primary" aria-label="New" />}
                      </span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{n.message}</p>
                    {n.signal && n.signal !== 'HOLD' && (
                      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {[
                          ['Entry', n.entryPrice?.toFixed(5), 'text-primary'],
                          ['Stop', n.stopLoss?.toFixed(5), 'text-short'],
                          ['Target', n.takeProfit?.toFixed(5), 'text-long'],
                          ['Confidence', `${n.confidence}%`, ''],
                        ].map(([label, value, tone]) => (
                          <div key={label} className="min-w-0 rounded-xl bg-secondary px-3 py-2">
                            <dt className="text-[11px] text-muted-foreground">{label}</dt>
                            <dd className={cn('truncate font-mono text-xs font-semibold', tone)}>{value ?? '—'}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {(n.pair || n.confluenceScore) && (
                      <p className="mt-2 flex gap-3 text-xs text-muted-foreground">
                        {n.pair && <span className="font-medium">{n.pair}</span>}
                        {n.confluenceScore && <span className="text-primary">{n.confluenceScore} confluence</span>}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
