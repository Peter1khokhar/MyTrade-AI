import { AdminNav } from './nav';

export function MobileAdminSidebar({ onClose }: { onClose?: () => void }) {
  return <AdminNav onNavigate={onClose} />;
}
