import { auth } from '@/lib/auth/auth';
import { DashboardOverview } from '@/components/dashboard/overview';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const session = await auth();
  const firstName = session?.user?.name?.split(' ')[0] || 'Trader';
  return <DashboardOverview firstName={firstName} />;
}
