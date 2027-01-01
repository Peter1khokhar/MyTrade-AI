import { FlaskConical } from 'lucide-react';

/** Shown next to signals whose strategy lost money on that kind of market in past testing. */
export function PracticeTag() {
  return (
    <span
      title="This strategy lost money on this kind of market in past testing. Follow it on paper only."
      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-border px-1.5 py-0.5 text-[11px] font-semibold text-slate-500"
    >
      <FlaskConical className="size-3" strokeWidth={2.2} /> Practice only
    </span>
  );
}
