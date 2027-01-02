import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/components/providers/theme-provider';
import './globals.css';

// Kept in the project, so no font is downloaded while building.
const inter = localFont({ src: './fonts/inter.woff2', weight: '100 900', variable: '--font-inter', display: 'swap' });
const poppins = localFont({
  src: [
    { path: './fonts/poppins-400.woff2', weight: '400' },
    { path: './fonts/poppins-500.woff2', weight: '500' },
    { path: './fonts/poppins-600.woff2', weight: '600' },
    { path: './fonts/poppins-700.woff2', weight: '700' },
  ],
  variable: '--font-poppins',
  display: 'swap',
});
const jetbrains = localFont({ src: './fonts/jetbrains-mono.woff2', weight: '100 800', variable: '--font-jetbrains', display: 'swap' });

export const metadata: Metadata = {
  title: {
    default: 'MyTrade AI: analyze smarter, trade with discipline',
    template: '%s · MyTrade AI',
  },
  description:
    'Rule-based market analysis with AI explanations and paper-trade tracking for Forex, Gold, Crypto and Indices. No real orders, no promises.',
  keywords: ['forex', 'trading', 'signals', 'AI', 'ICT', 'SMC', 'gold', 'bitcoin'],
  authors: [{ name: 'MyTrade AI' }],
};

export const viewport: Viewport = {
  themeColor: '#050b0e',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`dark ${poppins.variable} ${inter.variable} ${jetbrains.variable}`}>
      <body className="font-sans antialiased">
        <ThemeProvider attribute="data-theme" themes={['midnight', 'soft']} defaultTheme="midnight" storageKey="mytrade-theme" enableSystem={false} enableColorScheme={false} disableTransitionOnChange>
          {children}
          <Toaster position="top-right" theme="dark" closeButton toastOptions={{ className: 'font-sans', style: { background: 'var(--popover)', color: 'var(--popover-foreground)', borderColor: 'var(--border)' } }} />
        </ThemeProvider>
      </body>
    </html>
  );
}
