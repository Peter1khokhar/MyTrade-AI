'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { ProblemPage } from '@/components/problem-page';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <ProblemPage title="This page could not be shown" body="Something failed while loading it. Your signals and paper trades are safe.">
      <button type="button" onClick={() => retry()} className="btn-primary h-11 px-5">Try again</button>
      <Link href="/dashboard" className="inline-flex h-11 items-center rounded-[9px] border border-border px-5 text-sm font-medium hover:bg-secondary">Open dashboard</Link>
    </ProblemPage>
  );
}
