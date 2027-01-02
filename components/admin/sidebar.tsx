import { AdminNav } from './nav';

export function AdminSidebar() {
  return (
    <aside className="panel fixed inset-y-3 left-3 z-30 hidden w-[232px] overflow-hidden lg:block">
      <AdminNav />
    </aside>
  );
}
