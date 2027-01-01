import type { ReactNode } from 'react';
import { LogoMark } from '@/components/brand/logo';

/** Shared look of the "not found" and "something went wrong" screens. */
export function ProblemPage({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-16 text-center">
      <LogoMark />
      <h1 className="mt-6 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">{body}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
    </main>
  );
}
