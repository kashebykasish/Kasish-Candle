'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { useStore } from '@/context/Providers';
import { inr } from '@/lib/api';
import { useQuote } from '@/lib/useQuote';
import { EmptyState, PageHero } from '@/components/ui';


export default function CartPage() {
  const { items, setQty, removeItem, ready, settings } = useStore();
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState('');
  const quote = useQuote(items, applied);
  const open = settings?.store?.checkoutEnabled;

  if (!ready) return <div className="container-x py-24"><div className="skeleton h-40" /></div>;
  if (!items.length) return (<><PageHero title="Your Cart" /><EmptyState title="Your cart is empty" text="Discover something that feels like you." cta={['Continue shopping', '/shop']} /></>);

  const p = quote?.pricing;
  return (
    <>
      <PageHero title="Your Cart" />
      <div className="container-x grid gap-12 py-12 lg:grid-cols-[1fr_380px]">
        <ul className="divide-y divide-beige">
          {items.map((i) => (
            <li key={i.key || i._id} className="flex gap-5 py-6">
              <Link href={`/products/${i.slug}`} className="h-28 w-24 shrink-0 bg-beige/40">{i.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.image} alt={i.name} className="h-full w-full object-cover" />}</Link>
              <div className="flex-1">
                <div className="flex justify-between gap-4"><div><Link href={`/products/${i.slug}`} className="font-serif text-xl">{i.name}</Link><p className="text-xs text-ink/60">{i.variantName}</p></div>
                  <button aria-label={`Remove ${i.name}`} onClick={() => removeItem(i)}><X size={16} /></button></div>
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center border border-beige bg-white">
                    <button aria-label="Decrease quantity" onClick={() => setQty(i, i.quantity - 1)} className="p-2.5"><Minus size={12} /></button>
                    <span className="w-8 text-center text-sm">{i.quantity}</span>
                    <button aria-label="Increase quantity" onClick={() => setQty(i, i.quantity + 1)} className="p-2.5"><Plus size={12} /></button>
                  </div>
                  <span>{inr(i.price * i.quantity)}</span>
                </div>
              </div>
            </li>))}
        </ul>
        <aside className="h-fit border border-beige bg-white p-6">
          <h2 className="mb-5 text-2xl">Order summary</h2>
          <form onSubmit={(e) => { e.preventDefault(); setApplied(code.trim()); }} className="mb-5 flex gap-2">
            <input aria-label="Coupon code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Coupon code" className="input !py-2.5" />
            <button className="btn-outline !px-4 !py-2.5">Apply</button>
          </form>
          {quote?.couponError && <p className="field-error mb-3">{quote.couponError}</p>}
          {quote?.coupon && <p className="mb-3 text-xs text-gold">Coupon {quote.coupon} applied</p>}
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{inr(p?.subtotal ?? 0)}</dd></div>
            {p?.discount > 0 && <div className="flex justify-between text-gold"><dt>Discount</dt><dd>−{inr(p.discount)}</dd></div>}
            <div className="flex justify-between"><dt>Shipping</dt><dd>{p ? (p.shipping ? inr(p.shipping) : 'Free') : '—'}</dd></div>
            <div className="flex justify-between border-t border-beige pt-3 font-medium"><dt>Total</dt><dd>{inr(p?.total ?? 0)}</dd></div>
          </dl>
          {open ? <Link href={`/checkout${applied ? `?coupon=${encodeURIComponent(applied)}` : ''}`} className="btn-primary mt-6 w-full">Checkout</Link>
            : <p className="mt-6 border border-beige bg-ivory p-4 text-center text-xs leading-relaxed">Checkout is not open yet. We are preparing our first collection.</p>}
        </aside>
      </div>
    </>
  );
}

