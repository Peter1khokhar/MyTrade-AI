'use client';

import { BriefcaseBusiness, Bot, Hourglass, ScanSearch, type LucideIcon } from 'lucide-react';
import { AI_TEXT } from '@/components/dashboard/system-status';
import { useDesk } from '@/lib/context/desk-context';
import { CountUp } from './count-up';

function Card({ label, icon: Icon, hint, children }: { label: string; icon: LucideIcon; hint: string; children: React.ReactNode }) {
  return (
    <div className="panel p-4 transition-colors duration-[180ms] hover:bg-accent lg:p-5">
      <p className="flex items-center justify-between text-xs font-medium text-slate-500">
        {label} <Icon className="size-4" strokeWidth={1.9} />
      </p>
      <p className="mt-2.5 text-2xl font-semibold leading-none">{children}</p>
      <p className="mt-2 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

export function OverviewCards() {
  const { items, risk, ai, scanFailed } = useDesk();
  const checked = items?.filter((i) => i.ok).length ?? 0;
  const ready = items?.filter((i) => i.desk?.decision === 'BUY' || i.desk?.decision === 'SELL').length ?? 0;
  const candidates = items?.filter((i) => i.desk?.decision === 'CANDIDATE').length ?? 0;
  const wait = <span className="skeleton block h-6 w-10" />;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      <Card
        label="Pairs monitored"
        icon={ScanSearch}
        hint={!items ? (scanFailed ? 'The scan failed. Trying again.' : 'Scanning now') : checked === items.length ? 'All data is good' : `${items.length - checked} closed or without good data now`}
      >
        {items ? <span className="tabular-nums"><CountUp value={items.length} /></span> : wait}
      </Card>
      <Card label="Valid setups" icon={Hourglass} hint={items ? `${candidates} more waiting for confirmation` : 'Scanning now'}>
        {items ? <span className="tabular-nums"><CountUp value={ready} /></span> : wait}
      </Card>
      <Card label="Open positions" icon={BriefcaseBusiness} hint={risk ? `On paper, your limit is ${risk.settings.maxOpen}` : 'On paper'}>
        {risk ? <span className="tabular-nums"><CountUp value={risk.open.length} /></span> : wait}
      </Card>
      <Card label="AI engine" icon={Bot} hint={ai ? AI_TEXT[ai].hint : 'Checking'}>
        {ai ? AI_TEXT[ai].label.replace('AI ', '').replace(/^./, (c) => c.toUpperCase()) : wait}
      </Card>
    </div>
  );
}
