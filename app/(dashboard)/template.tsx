/** Mounted again on every page change, which plays the short page transition. */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-page">{children}</div>;
}
