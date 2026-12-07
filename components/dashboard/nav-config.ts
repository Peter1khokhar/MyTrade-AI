import {
  LayoutDashboard,
  Zap,
  LineChart,
  Star,
  History,
  BrainCircuit,
  Crown,
  UserRound,
  Settings,
  Bell,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  description?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Trade',
    items: [
      { title: 'Overview', href: '/dashboard', icon: LayoutDashboard, description: 'Performance and market snapshot' },
      { title: 'Signals', href: '/signals', icon: Zap, description: 'Generate an AI trade setup' },
      { title: 'Analysis', href: '/analysis', icon: LineChart, description: 'Multi-timeframe market read' },
      { title: 'Watchlist', href: '/watchlist', icon: Star, description: 'Instruments you follow' },
    ],
  },
  {
    label: 'Review',
    items: [
      { title: 'Trade journal', href: '/history', icon: History, description: 'Every tracked trade and its outcome' },
      { title: 'AI learning', href: '/learning', icon: BrainCircuit, description: 'What the model learned from your results' },
      { title: 'Notifications', href: '/notifications', icon: Bell, description: 'Alerts and trade updates' },
    ],
  },
  {
    label: 'Account',
    items: [
      { title: 'Plans', href: '/pricing', icon: Crown, description: 'Upgrade and billing' },
      { title: 'Profile', href: '/profile', icon: UserRound, description: 'Your account' },
      { title: 'Settings', href: '/settings', icon: Settings, description: 'Preferences and Telegram alerts' },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function findNavItem(pathname: string): NavItem | undefined {
  return ALL_NAV_ITEMS.find((i) => pathname === i.href || pathname.startsWith(i.href + '/'));
}
