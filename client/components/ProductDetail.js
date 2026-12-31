'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, Minus, Plus } from 'lucide-react';
import { useStore } from '@/context/Providers';
import { api, inr, isPriced, PRICE_SOON } from '@/lib/api';
import { Placeholder } from './ProductCard';

const SHOW_BUY_NOW = process.env.NEXT_PUBLIC_SHOW_BUY_NOW === 'true';

function Zoomable({ img, name }) {
  const [pos, setPos] = useState(null);
  return (
    <div className="relative aspect-square cursor-zoom-in overflow-hidden bg-beige/30"
      onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPos([((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100]); }}
      onMouseLeave={() => setPos(null)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img.url} alt={img.alt || name} className="h-full w-full object-cover transition-transform duration-200"
        style={pos ? { transform: 'scale(2)', transformOrigin: `${pos[0]}% ${pos[1]}%` } : undefined} />
    </div>
  );
}

function Reviews({ slug, user, toast }) {
  const [reviews, setReviews] = useState(null);
  const [form, setForm] = useState({ rating: 5, comment: '' });
  useEffect(() => { api(`/products/${slug}/reviews`).then((d) => setReviews(d.reviews)).catch(() => setReviews([])); }, [slug]);
  const submit = async (e) => {
    e.preventDefault();
    try { const r = await api(`/products/${slug}/reviews`, { method: 'POST', body: form }); toast(r.message); setForm({ rating: 5, comment: '' }); }
    catch (er) { toast(er.errors?.[0]?.message || er.message, 'error'); }
  };
  return (
    <section className="mt-16 border-t border-beige pt-10">
      <h2 className="mb-6 text-3xl">Customer reviews</h2>
      {reviews === null ? <div className="skeleton h-16" /> : reviews.length === 0 ? <p className="text-sm text-ink/60">No reviews yet.</p> : (
        <ul className="space-y-6">{reviews.map((r) => (
          <li key={r._id} className="border-b border-beige/60 pb-6">
            <div className="text-gold" aria-label={`${r.rating} out of 5`}>{'★'.repeat(r.rating)}<span className="text-beige">{'★'.repeat(5 - r.rating)}</span></div>
            <p className="mt-2 text-sm">{r.comment}</p>
            <p className="mt-2 text-[11px] uppercase tracking-widest text-ink/50">{r.name}{r.isVerifiedPurchase && ' · Verified purchase'}</p>
          </li>))}</ul>
      )}
      {user ? (
        <form onSubmit={submit} className="mt-8 max-w-lg space-y-3">
          <h3 className="text-xl">Write a review</h3>
          <select aria-label="Rating" value={form.rating} onChange={(e) => setForm({ ...form, rating: +e.target.value })} className="input">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
          <textarea required minLength={5} aria-label="Your review" value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} rows={4} className="input" placeholder="Share your experience" />
          <button className="btn-primary">Submit review</button>
        </form>
      ) : <p className="mt-8 text-sm"><Link href="/login" className="underline">Sign in</Link> to write a review.</p>}
    </section>
  );
}

export default function ProductDetail({ product: p }) {
  const { addToCart, toggleWish, wishlist, user, toast, settings } = useStore();
  const router = useRouter();
  const variants = p.variants.filter((v) => v.isActive);
  const [vid, setVid] = useState((variants.find((v) => v.stock > 0) || variants[0])?._id);
  const [qty, setQty] = useState(1);
  const [img, setImg] = useState(0);
  const v = variants.find((x) => x._id === vid) || variants[0];
  const out = !v || v.stock <= 0;
  const faved = wishlist.includes(p._id);
  const priced = isPriced(v?.price);
  const sale = priced && v?.compareAtPrice > v?.price;
  const wa = String(settings?.contact?.whatsapp || '').replace(/\D/g, '');
  const enquiryHref = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(`Hello KASHÉ, I'm interested in "${p.name}"${v ? ` (${v.name})` : ''}.`)}` : '/contact';
  const notes = p.fragranceNotes || {};
  const specs = [['Wax', p.waxType], ['Net weight', p.netWeight], ['Burn time', p.burnTime], ['Fragrance family', p.fragranceFamily], ...(p.specifications || []).map((s) => [s.label, s.value])].filter((r) => r[1]);

  // "Buy now" is switched off until payments go live: set NEXT_PUBLIC_SHOW_BUY_NOW=true to enable it.
  // Even when enabled it only shows if checkout is open and a payment method is available.
  const canBuy = SHOW_BUY_NOW && !!settings?.store?.checkoutEnabled && !!(settings?.payment?.razorpay || settings?.payment?.cod);
  const buyNow = async () => { await addToCart(p, v, qty); router.push('/checkout'); };

  return (
    <div className="container-x py-12">
      <nav aria-label="Breadcrumb" className="mb-8 text-xs uppercase tracking-widest text-ink/60">
        <Link href="/shop">Shop</Link> / <Link href={`/shop/${p.category?.slug}`}>{p.category?.name}</Link> / <span className="text-espresso">{p.name}</span>
      </nav>
      <div className="grid gap-12 lg:grid-cols-2">
        <div>
          {p.images.length ? <Zoomable img={p.images[img]} name={p.name} /> : <div className="aspect-square"><Placeholder /></div>}
          {p.images.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2">
              {p.images.map((i, n) => (
                <button key={n} onClick={() => setImg(n)} aria-label={`View image ${n + 1}`} className={`aspect-square overflow-hidden border ${n === img ? 'border-gold' : 'border-transparent'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}<img src={i.url} alt="" className="h-full w-full object-cover" />
                </button>))}
            </div>)}
        </div>

        <div>
          {p.fragranceFamily && <p className="eyebrow mb-3">{p.fragranceFamily}</p>}
          <h1 className="text-4xl md:text-5xl">{p.name}</h1>
          {p.ratingCount > 0 && <p className="mt-2 text-sm text-gold">★ {p.ratingAvg} <span className="text-ink/50">({p.ratingCount} reviews)</span></p>}
          {priced
            ? <p className="mt-5 text-2xl text-espresso">{inr(v.price)}{sale && <span className="ml-3 text-base text-ink/40 line-through">{inr(v.compareAtPrice)}</span>}</p>
            : <p className="mt-5 text-sm uppercase tracking-luxe text-gold">{PRICE_SOON}</p>}
          {p.shortDescription && <p className="mt-5 leading-relaxed text-ink/80">{p.shortDescription}</p>}

          {variants.length > 1 && (
            <fieldset className="mt-8"><legend className="label">Option</legend>
              <div className="flex flex-wrap gap-2">{variants.map((x) => (
                <button key={x._id} onClick={() => { setVid(x._id); setQty(1); }} aria-pressed={x._id === vid} disabled={x.stock <= 0}
                  className={`border px-4 py-2 text-sm transition ${x._id === vid ? 'border-espresso bg-espresso text-ivory' : 'border-beige hover:border-gold'} disabled:text-ink/30 disabled:line-through`}>{x.name}</button>))}</div>
            </fieldset>)}

          <p className={`mt-6 text-sm ${out ? 'text-red-700' : v.stock <= v.lowStockThreshold ? 'text-gold' : 'text-ink/60'}`}>
            {out ? 'Sold out' : v.stock <= v.lowStockThreshold ? `Only ${v.stock} left` : 'In stock'}
          </p>

          {!priced ? (
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <a href={enquiryHref} target={wa ? '_blank' : undefined} rel={wa ? 'noopener noreferrer' : undefined} className="btn-primary flex-1">Enquire about this product</a>
              <button aria-label={faved ? 'Remove from wishlist' : 'Add to wishlist'} onClick={() => toggleWish(p._id)} className="border border-beige bg-white p-3.5"><Heart size={18} className={faved ? 'fill-gold text-gold' : ''} /></button>
              <p className="w-full text-xs text-ink/60">This product will be available to order soon.</p>
            </div>
          ) : (<>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <div className="flex items-center border border-beige bg-white">
              <button aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-3"><Minus size={14} /></button>
              <span className="w-10 text-center text-sm" aria-live="polite">{qty}</span>
              <button aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(v?.stock || 1, 20, q + 1))} className="p-3"><Plus size={14} /></button>
            </div>
            <button disabled={out} onClick={() => addToCart(p, v, qty)} className="btn-primary flex-1">Add to cart</button>
            <button aria-label={faved ? 'Remove from wishlist' : 'Add to wishlist'} onClick={() => toggleWish(p._id)} className="border border-beige bg-white p-3.5"><Heart size={18} className={faved ? 'fill-gold text-gold' : ''} /></button>
          </div>
          {/* Shown only when customers can actually pay: checkout open AND Razorpay configured or COD enabled.
              Returns automatically once payments are set up. */}
          {canBuy && <button disabled={out} onClick={buyNow} className="btn-outline mt-3 w-full">Buy now</button>}
          </>)}

          <div className="mt-10 space-y-8 text-sm leading-relaxed">
            {p.description && <div><h2 className="label">Description</h2><p className="whitespace-pre-line">{p.description}</p></div>}
            {(notes.top?.length || notes.middle?.length || notes.base?.length) > 0 && (
              <div><h2 className="label">Fragrance notes</h2>
                <dl className="grid grid-cols-3 gap-3">{[['Top', notes.top], ['Heart', notes.middle], ['Base', notes.base]].map(([l, a]) => a?.length ? <div key={l}><dt className="text-gold">{l}</dt><dd>{a.join(', ')}</dd></div> : null)}</dl></div>)}
            {specs.length > 0 && <div><h2 className="label">Specifications</h2><dl className="divide-y divide-beige/60 border-y border-beige/60">{specs.map(([k, val]) => <div key={k} className="flex justify-between py-2"><dt className="text-ink/60">{k}</dt><dd>{val}</dd></div>)}</dl></div>}
            {p.careInstructions && <div><h2 className="label">Candle care</h2><p className="whitespace-pre-line">{p.careInstructions}</p></div>}
            <div><h2 className="label">Shipping</h2><p>Shipping charges are calculated at checkout. See our <Link href="/shipping-policy" className="underline">shipping policy</Link>.</p></div>
          </div>
        </div>
      </div>
      <Reviews slug={p.slug} user={user} toast={toast} />
    </div>
  );
}
