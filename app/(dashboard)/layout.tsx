import { auth } from '@/lib/auth/auth';
import { redirect } from 'next/navigation';
import { Sidebar } from '@/components/dashboard/sidebar';
import { Topbar } from '@/components/dashboard/topbar';
import { NotificationProvider } from '@/lib/context/notification-context';
import { DeskProvider } from '@/lib/context/desk-context';
import { MobileNav } from '@/components/dashboard/mobile-nav';
import { NotificationToast } from '@/components/dashboard/notification-toast';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  if (!session) {
    redirect('/login');
  }

  return (
    <NotificationProvider>
      <DeskProvider>
      <div className="min-h-screen">
        <Sidebar userName={session.user?.name} userEmail={session.user?.email} />
        <div className="lg:pl-[244px]">
          <Topbar userName={session.user?.name} userEmail={session.user?.email} />
          <main className="mx-auto w-full max-w-[1680px] px-4 pb-28 pt-5 lg:px-6 lg:pb-6 lg:pt-6">{children}</main>
        </div>
        <NotificationToast />
        <MobileNav />
      </div>
      </DeskProvider>
    </NotificationProvider>
  );
}
