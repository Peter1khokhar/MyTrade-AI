import { LandingNavbar } from '@/components/landing/navbar';
import { LandingHero } from '@/components/landing/hero';
import { LandingFeatures } from '@/components/landing/features';
import { LandingInstruments } from '@/components/landing/instruments';
import { LandingStats } from '@/components/landing/stats';
import { LandingCTA } from '@/components/landing/cta';
import { LandingFooter } from '@/components/landing/footer';

export default function HomePage() {
  return (
    <main className="relative min-h-screen">
      <LandingNavbar />
      <LandingHero />
      <LandingFeatures />
      <LandingStats />
      <LandingInstruments />
      <LandingCTA />
      <LandingFooter />
    </main>
  );
}
