'use client';

import { SidebarNav, UpgradeCard } from './sidebar';

interface MobileSidebarProps {
  onClose?: () => void;
}

export function MobileSidebar({ onClose }: MobileSidebarProps) {
  return (
    <div className="flex h-full flex-col">
      <SidebarNav onNavigate={onClose} />
      <UpgradeCard onNavigate={onClose} />
    </div>
  );
}
