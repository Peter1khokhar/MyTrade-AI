import type { ReactNode } from 'react';
import { LandingFooter } from '@/components/landing/footer';
import { LandingNavbar } from '@/components/landing/navbar';

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main className="min-h-screen">
      <LandingNavbar />
      <article className="mx-auto max-w-2xl px-5 pb-24 pt-32 text-[15px] leading-relaxed text-slate-500 [&_h2]:mb-2 [&_h2]:mt-9 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:mt-1.5 [&_p+p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm">Last updated {updated}</p>
        {children}
      </article>
      <LandingFooter />
    </main>
  );
}

export function Contact({ email }: { email: string }) {
  return email ? (
    <p>
      Write to <a href={`mailto:${email}`} className="text-foreground underline">{email}</a>.
    </p>
  ) : (
    <p>A contact address will be added here before the app opens to the public.</p>
  );
}
