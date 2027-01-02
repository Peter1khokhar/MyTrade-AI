'use client';

import { useState } from 'react';
import { signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { LogOut, Menu, User } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from '@/components/ui/sheet';
import { ThemeToggle } from '@/components/dashboard/theme-toggle';
import { MobileAdminSidebar } from './mobile-sidebar';

interface AdminTopbarProps {
  userName?: string | null;
  userEmail?: string | null;
}

export function AdminTopbar({ userName, userEmail }: AdminTopbarProps) {
  const router = useRouter();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const handleLogout = async () => {
    await signOut({ redirect: false });
    router.push('/login');
    router.refresh();
  };

  const initials = userName
    ? userName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'A';

  return (
    <header className="h-[66px] bg-background/70 backdrop-blur-xl flex items-center justify-between px-4 lg:px-6 sticky top-0 z-30 transition-colors">
      {/* Left - Mobile Menu */}
      <div className="flex items-center gap-3">
        <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
          <SheetTrigger className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-secondary hover:bg-primary/10 transition-colors">
            <Menu className="w-4.5 h-4.5 text-foreground" />
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-64 bg-card border-r border-border">
            <MobileAdminSidebar onClose={() => setIsMobileOpen(false)} />
          </SheetContent>
        </Sheet>

        {/* Admin Badge - Desktop */}
        <div className="hidden lg:flex items-center gap-1.5 px-3 py-1 bg-primary/10 border border-primary/30 rounded-full">
          <span className="text-[11px] font-medium text-primary">
            Admin Mode
          </span>
        </div>

        {/* Logo Mobile */}
        <div className="flex lg:hidden items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center">
            <span className="text-primary-foreground text-xs font-bold">A</span>
          </div>
          <span className="font-semibold text-foreground text-sm">
            Admin
          </span>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2 lg:gap-3">
        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 p-1 rounded-full hover:bg-primary/10 transition-colors outline-none cursor-pointer">
            <Avatar className="w-8 h-8 bg-primary">
              <AvatarFallback className="bg-transparent text-primary-foreground text-xs font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="hidden md:block text-left">
              <p className="text-xs font-medium text-foreground leading-tight">
                {userName || 'Admin'}
              </p>
              <p className="text-[11px] text-muted-foreground leading-tight">
                Administrator
              </p>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-48 bg-card border-border"
          >
            <DropdownMenuItem
              onClick={() => router.push('/dashboard')}
              className="text-foreground text-sm focus:bg-primary/10"
            >
              <User className="w-3.5 h-3.5 mr-2" />
              User View
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-secondary" />
            <DropdownMenuItem
              onClick={handleLogout}
              className="text-short text-sm focus:text-short focus:bg-short/10"
            >
              <LogOut className="w-3.5 h-3.5 mr-2" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}