'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  LayoutDashboard, Package, FolderTree, ShoppingCart, Users, Boxes, TicketPercent, Star, Inbox, Settings,
  Menu, X, ExternalLink, LogOut, Newspaper,
} from 'lucide-react';
import { useStore } from '@/context/Providers';
import { api } from '@/lib/api';
import BrandLoader from '@/components/BrandLoader';

const NAV = [
  ['Dashboard', '/admin', LayoutDashboard],
  ['Products', '/admin/products', Package],
  ['Categories', '/admin/categories', FolderTree],
  ['Orders', '/admin/orders', ShoppingCart],
  ['Inventory', '/admin/inventory', Boxes],
  ['Customers', '/admin/customers', Users],
  ['Coupons', '/admin/coupons', TicketPercent],
  ['Reviews', '/admin/reviews', Star],
  ['Blog', '/admin/blog', Newspaper],
  ['Messages', '/admin/messages', Inbox],
  ['Settings', '/admin/settings', Settings],
];

function Sidebar({ path, onNavigate }) {
  return (
    <div className="flex h-full flex-col bg-espresso text-beige">
      <div className="border-b border-beige/15 px-6 py-6">
        <Link href="/admin" onClick={onNavigate} className="block leading-none">
          <span className="font-serif text-2xl tracking-[0.3em] text-ivory">KASHÉ</span>
          <span className="mt-1 block text-[9px] uppercase tracking-[0.3em] text-gold">Admin</span>
        </Link>
      </div>
      <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 py-4">
        {NAV.map(([label, href, Icon]) => {
          const active = href === '/admin' ? path === '/admin' : path.startsWith(href);
          return (
            <Link key={href} href={href} onClick={onNavigate} aria-current={active ? 'page' : undefined}
              className={`mb-1 flex items-center gap-3 rounded px-3 py-2.5 text-sm transition ${active ? 'bg-ivory/10 text-ivory' : 'hover:bg-ivory/5 hover:text-ivory'}`}>
              <Icon size={17} className={active ? 'text-gold' : ''} /> {label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-beige/15 p-3 text-sm">
        <Link href="/" target="_blank" className="flex items-center gap-3 rounded px-3 py-2.5 hover:bg-ivory/5 hover:text-ivory"><ExternalLink size={17} /> View store</Link>
      </div>
    </div>
  );
}

export default function AdminShell({ children }) {
  const { user, ready, logout } = useStore();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [store, setStore] = useState(null);

  useEffect(() => { if (ready && !user) router.replace(`/login?next=${encodeURIComponent(path)}`); }, [ready, user, router, path]);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (user?.role === 'admin') api('/admin/settings').then((d) => setStore(d.settings.store)).catch(() => {});
  }, [user, path]);

  if (!ready || !user) return <div className="flex min-h-screen items-center justify-center bg-ivory"><BrandLoader label="Loading admin" /></div>;
  if (user.role !== 'admin') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ivory text-center">
        <h1 className="text-3xl">Admin access only</h1>
        <p className="text-sm text-ink/70">You are signed in as {user.email}, which is not an admin account.</p>
        <Link href="/" className="btn-outline">Back to store</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF6EF] text-ink">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 lg:block"><Sidebar path={path} /></aside>
      {open && (
        <div className="fixed inset-0 z-50 bg-espresso/50 lg:hidden" onClick={() => setOpen(false)}>
          <div className="h-full w-64" onClick={(e) => e.stopPropagation()}><Sidebar path={path} onNavigate={() => setOpen(false)} /></div>
        </div>
      )}
      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-beige bg-white px-4 md:px-8">
          <div className="flex items-center gap-3">
            <button className="p-1 lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((o) => !o)}>{open ? <X size={20} /> : <Menu size={20} />}</button>
            {store && (
              <div className="flex flex-wrap gap-2 text-[11px]">
                {store.comingSoon && <span className="rounded-full bg-gold/20 px-2.5 py-1 text-espresso">Coming soon mode</span>}
                <span className={`rounded-full px-2.5 py-1 ${store.checkoutEnabled ? 'bg-green-100 text-green-800' : 'bg-red-50 text-red-800'}`}>Checkout {store.checkoutEnabled ? 'open' : 'closed'}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-ink/60 sm:inline">{user.email}</span>
            <button onClick={async () => { await logout(); router.push('/login'); }} className="flex items-center gap-1.5 text-ink/70 hover:text-espresso"><LogOut size={16} /> Log out</button>
          </div>
        </header>
        <main className="p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
