'use client';

import { SidebarNav, TestingCard } from './sidebar';

interface MobileSidebarProps {
  onClose?: () => void;
}

export function MobileSidebar({ onClose }: MobileSidebarProps) {
  return (
    <div className="flex h-full flex-col">
      <SidebarNav onNavigate={onClose} />
      <TestingCard onNavigate={onClose} />
    </div>
  );
}
