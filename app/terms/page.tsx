import type { Metadata } from 'next';
import { Contact, LegalPage } from '@/components/legal/legal-page';
import { getSettings } from '@/lib/app-settings';

export const metadata: Metadata = { title: 'Terms' };
export const revalidate = 3600;

export default async function TermsPage() {
  const { supportEmail } = await getSettings();
  return (
    <LegalPage title="Terms of use" updated="1 January 2027">
      <h2>What the app is</h2>
      <p>MyTrade AI reads market charts with fixed rules, lets an AI model explain the result, and follows the ideas as paper trades. It is a research and learning tool that is still being tested. It does not place real trades or hold money.</p>
      <h2>Not financial advice</h2>
      <p>Nothing here is a recommendation made for you personally. We are not a registered investment adviser. Signals can be wrong, and some of the strategies lost money in our own tests. Those are marked as practice.</p>
      <p>Trading currencies, metals, crypto and indices can cost you all the money you put in. Any decision to trade with real money, and its result, is yours.</p>
      <h2>Results</h2>
      <p>Results shown in the app come from paper trades or from replaying past prices. Real trading has extra costs and delays. Past results do not tell you what will happen next.</p>
      <h2>Price</h2>
      <p>The app is free during testing. If paid plans come later, you will see the price and the refund rules before you pay, and nothing will be charged without your agreement.</p>
      <h2>Using it fairly</h2>
      <ul>
        <li>Keep your password to yourself and use your own account.</li>
        <li>Do not resell the signals or overload the service with automated requests.</li>
        <li>We may pause an account that breaks these rules.</li>
      </ul>
      <h2>Availability</h2>
      <p>Prices, AI answers and alerts come from outside services and can be late, wrong or missing. Do not rely on the app as your only source.</p>
      <h2>Contact</h2>
      <Contact email={supportEmail} />
    </LegalPage>
  );
}
