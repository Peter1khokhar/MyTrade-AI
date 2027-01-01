import type { Metadata } from 'next';
import { Contact, LegalPage } from '@/components/legal/legal-page';
import { getSettings } from '@/lib/app-settings';

export const metadata: Metadata = { title: 'Privacy' };
export const revalidate = 3600;

export default async function PrivacyPage() {
  const { supportEmail } = await getSettings();
  return (
    <LegalPage title="Privacy" updated="1 January 2027">
      <h2>What we keep</h2>
      <ul>
        <li>Your name, email address and, if you use one, your password in a scrambled form that we cannot read.</li>
        <li>If you sign in with Google: your name, email address and profile picture from Google.</li>
        <li>What you do in the app: watchlist, risk settings, signals, paper trades and notifications.</li>
        <li>If you connect Telegram: your Telegram chat number and username, so alerts can reach you.</li>
        <li>Your network address, for up to one day, to stop password guessing and misuse.</li>
      </ul>
      <h2>What we do not do</h2>
      <p>We do not sell your data, show ads or use advertising trackers. We do not ask for bank, card or broker details. The app never places real trades.</p>
      <h2>Who else handles data</h2>
      <ul>
        <li>Vercel runs the website and MongoDB Atlas stores the database.</li>
        <li>Google Gemini writes the explanations. It gets market data, a summary of how past paper trades went, and the questions you type to the assistant. It does not get your name or email, so please do not put private details in a question.</li>
        <li>Google (Gmail) or Brevo delivers our emails, and Telegram delivers alerts if you connect it.</li>
      </ul>
      <h2>Cookies</h2>
      <p>One cookie keeps you signed in. Your browser also remembers your colour theme.</p>
      <h2>Your choices</h2>
      <p>You can disconnect Telegram on your profile at any time. To get a copy of your data or have your account deleted, contact us from the address you signed up with.</p>
      <h2>Contact</h2>
      <Contact email={supportEmail} />
    </LegalPage>
  );
}
