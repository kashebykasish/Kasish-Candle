'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import Logo from './Logo';
import { useStore } from '@/context/Providers';
import { startProgress } from '@/lib/navProgress';

const NAV = [
  ['Shop All', '/shop'],
  ['Candles', '/shop?category=signature-candles,decorative-candles'],
  ['Scented', '/shop/signature-candles'],
  ['Decorative', '/shop/decorative-candles'],
  ['Gift Sets', '/shop/gift-collections'],
  ['Wax Melts', '/shop/wax-melts'],
  ['Home Fragrance', '/shop/home-fragrance'],
  ['Our Story', '/our-story'],
  ['Blog', '/blog'],
];

export default function Header({ settings }) {
  const { count, user, wishlist } = useStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const [q, setQ] = useState('');
  const [msgIdx, setMsgIdx] = useState(0);
  const msgs = settings?.announcements?.length ? settings.announcements : ['Welcome to KASHÉ – The Art of Scent.'];

  useEffect(() => {
    if (msgs.length < 2) return;
    const t = setInterval(() => setMsgIdx((i) => (i + 1) % msgs.length), 5000);
    return () => clearInterval(t);
  }, [msgs.length]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; }, [open]);

  const submit = (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    setSearch(false); setOpen(false);
    startProgress();
    router.push(`/shop?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <header className="sticky top-0 z-50 bg-ivory/95 backdrop-blur">
      <div className="bg-espresso py-2 text-center text-[11px] uppercase tracking-[0.2em] text-ivory">{msgs[msgIdx]}</div>
      <div className="container-x flex h-20 items-center justify-between border-b border-beige/70">
        <div className="md:hidden"><button aria-label="Open menu" onClick={() => setOpen(true)} className="p-2"><Menu size={22} /></button></div>
        <div className="hidden md:block"><Logo /></div>
        <div className="md:hidden"><Logo /></div>

        <nav aria-label="Main" className="hidden items-center gap-6 xl:gap-8 lg:flex">
          {NAV.filter((n) => !['Candles', 'Scented'].includes(n[0]) || false).map(([label, href]) => (
            <Link key={label} href={href} className="text-[11px] uppercase tracking-[0.2em] text-espresso transition hover:text-gold">{label}</Link>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-3">
          <button aria-label="Search" onClick={() => setSearch((s) => !s)} className="p-2 hover:text-gold"><Search size={20} /></button>
          <Link aria-label="Account" href={user ? '/account' : '/login'} className="hidden p-2 hover:text-gold md:block"><User size={20} /></Link>
          <Link aria-label="Wishlist" href="/wishlist" className="relative hidden p-2 hover:text-gold md:block">
            <Heart size={20} />{wishlist.length > 0 && <span className="absolute right-0 top-0 h-2 w-2 rounded-full bg-gold" />}
          </Link>
          <Link aria-label={`Cart, ${count} items`} href="/cart" className="relative p-2 hover:text-gold">
            <ShoppingBag size={20} />
            {count > 0 && <span className="absolute -right-0.5 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] text-espresso">{count}</span>}
          </Link>
        </div>
      </div>

      {search && (
        <form onSubmit={submit} className="border-b border-beige bg-white">
          <div className="container-x flex items-center gap-3 py-3">
            <Search size={18} className="text-gold" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search candles, fragrances…" aria-label="Search products" className="flex-1 bg-transparent py-2 text-sm outline-none" />
            <button type="button" aria-label="Close search" onClick={() => setSearch(false)}><X size={18} /></button>
          </div>
        </form>
      )}

      {open && (
        <div className="fixed inset-0 z-[60] bg-ivory" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="flex h-20 items-center justify-between px-5">
            <Logo /><button aria-label="Close menu" onClick={() => setOpen(false)} className="p-2"><X size={24} /></button>
          </div>
          <nav className="flex flex-col gap-1 px-5 pt-4">
            {NAV.filter((n) => !['Candles', 'Scented'].includes(n[0])).map(([label, href]) => (
              <Link key={label} href={href} onClick={() => setOpen(false)} className="border-b border-beige/60 py-4 font-serif text-2xl text-espresso">{label}</Link>
            ))}
            <Link href={user ? '/account' : '/login'} onClick={() => setOpen(false)} className="py-4 text-sm uppercase tracking-luxe">{user ? 'My Account' : 'Sign In'}</Link>
            <Link href="/wishlist" onClick={() => setOpen(false)} className="py-2 text-sm uppercase tracking-luxe">Wishlist</Link>
          </nav>
        </div>
      )}
    </header>
  );
}
