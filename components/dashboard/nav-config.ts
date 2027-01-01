import {
  LayoutDashboard,
  Zap,
  LineChart,
  Star,
  History,
  BrainCircuit,
  Crown,
  CandlestickChart,
  UserRound,
  Settings,
  Bell,
  Bot,
  ChartNoAxesCombined,
  ShieldCheck,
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
      { title: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, description: 'Markets, setups and open trades at a glance' },
      { title: 'Live markets', href: '/markets', icon: CandlestickChart, description: 'Watchlist, full chart and AI analysis' },
      { title: 'AI analyst', href: '/assistant', icon: Bot, description: 'Ask why a market is on BUY, SELL or WAIT' },
      { title: 'Trading signals', href: '/signals', icon: Zap, description: 'Ask for a signal and see live setups' },
      { title: 'Market analysis', href: '/analysis', icon: LineChart, description: 'Multi-timeframe market read' },
      { title: 'Watchlist', href: '/watchlist', icon: Star, description: 'Instruments you follow' },
    ],
  },
  {
    label: 'Review',
    items: [
      { title: 'Performance', href: '/performance', icon: ChartNoAxesCombined, description: 'Do the signals make a profit?' },
      { title: 'Signal history', href: '/history', icon: History, description: 'Every tracked trade and its outcome' },
      { title: 'AI learning', href: '/learning', icon: BrainCircuit, description: 'What the model learned from your results' },
      { title: 'Notifications', href: '/notifications', icon: Bell, description: 'Alerts and trade updates' },
    ],
  },
  {
    label: 'Account',
    items: [
      { title: 'Risk management', href: '/risk', icon: ShieldCheck, description: 'Limits and position size' },
      { title: 'Plans', href: '/pricing', icon: Crown, description: 'What is included' },
      { title: 'Profile', href: '/profile', icon: UserRound, description: 'Your account' },
      { title: 'Settings', href: '/settings', icon: Settings, description: 'Preferences and Telegram alerts' },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function findNavItem(pathname: string): NavItem | undefined {
  return ALL_NAV_ITEMS.find((i) => pathname === i.href || pathname.startsWith(i.href + '/'));
}
