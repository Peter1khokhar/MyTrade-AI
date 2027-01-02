'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useNotifications } from '@/lib/context/notification-context';
import { TrendingUp, TrendingDown, Target, X, Bell } from 'lucide-react';
import { cn } from '@/lib/utils';

export function NotificationToast() {
  const router = useRouter();
  const { latestNotification } = useNotifications();
  const [visibleNotification, setVisibleNotification] = useState<any>(null);

  useEffect(() => {
    if (latestNotification) {
      setVisibleNotification(latestNotification);

      // Auto hide after 8 seconds
      const timer = setTimeout(() => {
        setVisibleNotification(null);
      }, 8000);

      return () => clearTimeout(timer);
    }
  }, [latestNotification]);

  if (!visibleNotification) return null;

  const isBuy = visibleNotification.signal === 'BUY';
  const isSell = visibleNotification.signal === 'SELL';
  const SignalIcon = isBuy ? TrendingUp : isSell ? TrendingDown : Target;

  return (
    <AnimatePresence>
      {visibleNotification && (
        <motion.div
          initial={{ opacity: 0, x: 400, scale: 0.9 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 400, scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 300, damping: 25 }}
          className="fixed top-20 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] cursor-pointer"
          onClick={() => {
            router.push('/notifications');
            setVisibleNotification(null);
          }}
        >
          <div
            className={cn(
              'bg-card rounded-2xl shadow-2xl border overflow-hidden',
              isBuy && 'border-long/40',
              isSell && 'border-short/40',
              !isBuy && !isSell && 'border-primary/40'
            )}
          >
            {/* Header */}
            <div
              className={cn(
                'p-3 flex items-center justify-between',
                isBuy && 'bg-long/10',
                isSell && 'bg-short/10',
                !isBuy && !isSell && 'bg-primary/10'
              )}
            >
              <div className="flex items-center gap-2">
                <div
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center',
                    isBuy && 'bg-long',
                    isSell && 'bg-short',
                    !isBuy && !isSell && 'bg-primary'
                  )}
                >
                  <SignalIcon className="w-4 h-4 text-primary-foreground" />
                </div>
                <div>
                  <p className="text-xs font-bold text-foreground">
                    {visibleNotification.signal} Signal
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {visibleNotification.pair}
                  </p>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setVisibleNotification(null);
                }}
                className="p-2 rounded-full hover:bg-primary/10 transition-colors"
              >
                <X className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
            </div>

            {/* Body */}
            <div className="p-3 space-y-2">
              <p className="text-xs font-semibold text-foreground">
                {visibleNotification.title}
              </p>

              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="p-2 bg-secondary rounded-xl">
                  <p className="text-muted-foreground">Entry</p>
                  <p className="font-mono font-bold text-foreground">
                    {visibleNotification.entryPrice?.toFixed(5)}
                  </p>
                </div>
                <div className="p-2 bg-secondary rounded-xl">
                  <p className="text-muted-foreground">Confidence</p>
                  <p className="font-bold text-primary">
                    {visibleNotification.confidence}%
                  </p>
                </div>
                <div className="p-2 bg-secondary rounded-xl">
                  <p className="text-muted-foreground">Confluence</p>
                  <p className="font-bold text-primary">
                    {visibleNotification.confluenceScore}
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-primary font-medium flex items-center gap-1">
                <Bell className="w-3 h-3" />
                Click to view details
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}