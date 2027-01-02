'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Crown, Star, Clock, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface UserCardProps {
  user: any;
}

export function UserCard({ user }: UserCardProps) {
  const initials = user.name
    ?.split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const isPro = ['weekly', 'monthly'].includes(user.plan);
  const isSpecial = user.isSpecial;
  const isExpired = user.planExpiry && new Date(user.planExpiry) < new Date();

  const getPlanBadge = () => {
    if (isSpecial) {
      return (
        <Badge className="bg-primary/10 text-primary border-0 text-[11px] px-1.5 py-0 h-4">
          <Star className="w-2.5 h-2.5 mr-0.5" strokeWidth={1.9} />
          Special
        </Badge>
      );
    }
    if (isPro && !isExpired) {
      return (
        <Badge className="bg-primary/10 text-primary border-0 text-[11px] px-1.5 py-0 h-4">
          <Crown className="w-2.5 h-2.5 mr-0.5" strokeWidth={1.9} />
          {user.plan === 'weekly' ? 'Weekly' : 'Monthly'}
        </Badge>
      );
    }
    if (user.plan === 'free_trial') {
      return (
        <Badge className="bg-primary/10 text-primary border-0 text-[11px] px-1.5 py-0 h-4">
          <Clock className="w-2.5 h-2.5 mr-0.5" strokeWidth={1.9} />
          Trial
        </Badge>
      );
    }
    if (isExpired) {
      return (
        <Badge className="bg-short/10 text-short border-0 text-[11px] px-1.5 py-0 h-4">
          Expired
        </Badge>
      );
    }
    return (
      <Badge className="bg-secondary text-muted-foreground border-0 text-[11px] px-1.5 py-0 h-4">
        Free
      </Badge>
    );
  };

  return (
    <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.15 }}>
      <Link href={`/admin/users/${user._id}`}>
        <div className="panel p-4 group cursor-pointer">
          <div className="flex items-center gap-3">
            <Avatar
              className={cn(
                'w-10 h-10',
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
                <AvatarFallback className="bg-transparent text-current text-xs font-medium">
                  {initials}
                </AvatarFallback>
              )}
            </Avatar>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-0.5">
                <p className="text-sm font-semibold text-foreground truncate">
                  {user.name}
                </p>
                {getPlanBadge()}
              </div>
              <p className="text-xs text-muted-foreground truncate">
                {user.email}
              </p>
              {user.lastPayment && (
                <p className="text-[11px] text-primary mt-0.5">
                  ₹{user.lastPayment.amount} •{' '}
                  {new Date(user.lastPayment.createdAt).toLocaleDateString('en-IN')}
                </p>
              )}
            </div>

            <ChevronRight
              className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all"
              strokeWidth={1.9}
            />
          </div>
        </div>
      </Link>
    </motion.div>
  );
}