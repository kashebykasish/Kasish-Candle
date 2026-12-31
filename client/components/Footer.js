import Link from 'next/link';
import { Mail, Phone } from 'lucide-react';
import Instagram from './InstagramIcon';
import Logo from './Logo';
import NewsletterForm from './NewsletterForm';
import { BRAND_EMAIL } from '@/lib/brand';

const col = (title, links) => (
  <div>
    <h3 className="mb-5 font-sans text-[11px] uppercase tracking-luxe text-gold">{title}</h3>
    <ul className="space-y-3 text-sm text-beige">
      {links.map(([l, h]) => <li key={l}><Link href={h} className="transition hover:text-ivory">{l}</Link></li>)}
    </ul>
  </div>
);

export default function Footer({ settings }) {
  const c = { ...settings?.contact, email: settings?.contact?.email || BRAND_EMAIL };
  const insta = settings?.social?.instagram || 'https://www.instagram.com/kashebykasish';
  return (
    <footer className="mt-24 bg-espresso text-beige">
      <div className="container-x grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo light />
          <p className="mt-6 max-w-sm text-sm leading-relaxed">{settings?.brand?.description || 'KASHÉ is a fragrance-inspired lifestyle brand created to bring warmth, elegance and beautiful experiences into everyday spaces.'}</p>
          <p className="mt-6 text-[11px] uppercase tracking-luxe text-gold">Kashé by Kasish</p>
          <div className="mt-6 max-w-sm"><NewsletterForm dark /></div>
        </div>
        {col('Shop', [['All Products', '/shop'], ['Scented Candles', '/shop/signature-candles'], ['Decorative Candles', '/shop/decorative-candles'], ['Gift Sets', '/shop/gift-collections'], ['Wax Melts', '/shop/wax-melts'], ['Home Fragrance', '/shop/home-fragrance']])}
        {col('Support', [['Contact Us', '/contact'], ['FAQ', '/faq'], ['Track Order', '/track-order'], ['Candle Care Guide', '/candle-care-guide'], ['Shipping Policy', '/shipping-policy'], ['Returns & Refunds', '/return-refund-policy']])}
        <div>
          {col('Company', [['About KASHÉ', '/about'], ['Our Story', '/our-story'], ['Blog', '/blog'], ['Privacy Policy', '/privacy-policy'], ['Terms & Conditions', '/terms-and-conditions']])}
          <ul className="mt-8 space-y-3 text-sm">
            {c.email && <li className="flex items-center gap-2"><Mail size={14} /> <a href={`mailto:${c.email}`}>{c.email}</a></li>}
            {c.phone && <li className="flex items-center gap-2"><Phone size={14} /> <a href={`tel:${c.phone}`}>{c.phone}</a></li>}
            <li className="flex items-center gap-2"><Instagram size={14} /> <a href={insta} target="_blank" rel="noopener noreferrer">{settings?.social?.instagramHandle || '@kashebykasish'}</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-beige/20 py-6 text-center text-[11px] uppercase tracking-[0.2em]">© {new Date().getFullYear()} KASHÉ by Kasish. All rights reserved.</div>
    </footer>
  );
}
