import './globals.css';
import { Cormorant_Garamond, Inter } from 'next/font/google';
import Providers from '@/context/Providers';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import WhatsAppButton from '@/components/WhatsAppButton';
import SiteChrome from '@/components/SiteChrome';
import RouteProgress from '@/components/RouteProgress';
import { Suspense } from 'react';
import { safe } from '@/lib/api';

const serif = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-serif' });
const sans = Inter({ subsets: ['latin'], variable: '--font-sans' });

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'KASHÉ – The Art of Scent', template: '%s | KASHÉ' },
  description: 'KASHÉ by Kasish: thoughtfully crafted candles and home fragrance for beautiful spaces.',
  openGraph: { siteName: 'KASHÉ', type: 'website', locale: 'en_IN' },
  alternates: { canonical: '/' },
};

export default async function RootLayout({ children }) {
  const data = await safe('/settings/public');
  const settings = data?.settings || null;
  return (
    <html lang="en-IN" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <Suspense fallback={null}><RouteProgress /></Suspense>
        <Providers settings={settings}>
          <SiteChrome header={<Header settings={settings} />} footer={<Footer settings={settings} />} extras={<WhatsAppButton number={settings?.contact?.whatsapp} />}>
            {children}
          </SiteChrome>
        </Providers>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: 'KASHÉ', alternateName: 'KASHÉ BY KASISH', url: SITE, sameAs: [settings?.social?.instagram].filter(Boolean) }) }} />
      </body>
    </html>
  );
}
