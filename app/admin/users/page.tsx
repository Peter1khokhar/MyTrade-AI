'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { UserCard } from '@/components/admin/user-card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Search,
  Loader2,
  Users as UsersIcon,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const PLANS = ['all', 'free', 'free_trial', 'weekly', 'monthly', 'special'];
const STATUS = ['all', 'pro', 'free', 'trial', 'expired', 'special'];
const SORTS = [
  { value: 'recent', label: 'Recent' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'name', label: 'Name' },
  { value: 'spent', label: 'Most Spent' },
];

export default function AdminUsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState<any>(null);

  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('recent');
  const [page, setPage] = useState(1);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        search,
        plan: planFilter,
        status: statusFilter,
        sort,
        page: page.toString(),
        limit: '20',
      });

      const res = await fetch(`/api/admin/users?${params}`);
      const data = await res.json();

      if (data.success) {
        setUsers(data.users);
        setPagination(data.pagination);
      }
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchUsers, 300);
    return () => clearTimeout(timer);
  }, [search, planFilter, statusFilter, sort, page]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-2xl lg:text-[28px] font-semibold text-foreground flex items-center gap-2">
          Users Management
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {pagination?.total || 0} total users
        </p>
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="panel p-4 space-y-3"
      >
        {/* Search */}
        <div className="relative">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground"
            strokeWidth={1.9}
          />
          <Input
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-10 h-11 text-foreground text-sm"
          />
        </div>

        {/* Filters Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Plan Filter */}
          <div>
            <p className="text-[11px] text-muted-foreground mb-1.5">
              Plan
            </p>
            <div className="flex flex-wrap gap-1">
              {PLANS.map((p) => (
                <button
                  key={p}
                  onClick={() => {
                    setPlanFilter(p);
                    setPage(1);
                  }}
                  className={cn(
                    'inline-flex min-h-9 items-center rounded-full px-3 text-xs font-medium transition-colors',
                    planFilter === p
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-muted-foreground hover:text-foreground'
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Status Filter */}
          <div>
            <p className="text-[11px] text-muted-foreground mb-1.5">
              Status
            </p>
            <div className="flex flex-wrap gap-1">
              {STATUS.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setStatusFilter(s);
                    setPage(1);
                  }}
                  className={cn(
                    'inline-flex min-h-9 items-center rounded-full px-3 text-xs font-medium transition-colors',
                    statusFilter === s
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-muted-foreground hover:text-foreground'
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Sort */}
          <div>
            <p className="text-[11px] text-muted-foreground mb-1.5">
              Sort By
            </p>
            <div className="flex flex-wrap gap-1">
              {SORTS.map((s) => (
                <button
                  key={s.value}
                  onClick={() => setSort(s.value)}
                  className={cn(
                    'inline-flex min-h-9 items-center rounded-full px-3 text-xs font-medium transition-colors',
                    sort === s.value
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-muted-foreground hover:text-foreground'
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-5 h-5 animate-spin text-primary" strokeWidth={1.9} />
        </div>
      )}

      {/* Users Grid */}
      {!isLoading && users.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {users.map((user, i) => (
            <motion.div
              key={user._id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <UserCard user={user} />
            </motion.div>
          ))}
        </div>
      )}

      {/* Empty */}
      {!isLoading && users.length === 0 && (
        <div className="text-center py-16">
          <UsersIcon
            className="w-10 h-10 text-muted-foreground mx-auto mb-3"
            strokeWidth={1}
          />
          <p className="text-sm text-muted-foreground">
            No users found
          </p>
        </div>
      )}

      {/* Pagination */}
      {!isLoading && pagination && pagination.pages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Page {pagination.page} of {pagination.pages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="bg-secondary border-0 text-foreground hover:bg-primary/10 h-8"
            >
              <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.9} />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
              disabled={page === pagination.pages}
              className="bg-secondary border-0 text-foreground hover:bg-primary/10 h-8"
            >
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.9} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}