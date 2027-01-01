import type { Metadata } from 'next';
import Link from 'next/link';
import { ProblemPage } from '@/components/problem-page';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <ProblemPage title="This page does not exist" body="The address may be mistyped, or the page has moved.">
      <Link href="/dashboard" className="btn-primary h-11 px-5">Open dashboard</Link>
      <Link href="/" className="inline-flex h-11 items-center rounded-[9px] border border-border px-5 text-sm font-medium hover:bg-secondary">Home page</Link>
    </ProblemPage>
  );
}
