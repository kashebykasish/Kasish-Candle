'use client';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useStore } from '@/context/Providers';
import { inr, isPriced, PRICE_SOON } from '@/lib/api';

export function Placeholder({ label = 'KASHÉ' }) {
  return <div className="flex h-full w-full items-center justify-center bg-beige/40 font-serif text-2xl tracking-[0.3em] text-gold">{label[0]}</div>;
}

export default function ProductCard({ product: p }) {
  const { addToCart, toggleWish, wishlist } = useStore();
  const active = p.variants.filter((v) => v.isActive);
  const first = active.find((v) => v.stock > 0) || active[0];
  const soldOut = p.totalStock <= 0;
  const faved = wishlist.includes(p._id);
  const priced = active.filter((v) => isPriced(v.price));
  const hasPrice = priced.length > 0;
  const fromPrice = hasPrice ? Math.min(...priced.map((v) => v.price)) : 0;
  const onSale = isPriced(first?.price) && first?.compareAtPrice > first?.price;
  const multi = active.length > 1;
  const multiPrice = new Set(priced.map((v) => v.price)).size > 1;

  return (
    <article className="group relative">
      <div className="relative aspect-[4/5] overflow-hidden bg-beige/30">
        <Link href={`/products/${p.slug}`} aria-label={p.name} className="block h-full">
          {p.images[0] ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.images[0].url} alt={p.images[0].alt || p.name} loading="lazy" className={`h-full w-full object-cover transition duration-700 ${p.images[1] ? 'group-hover:opacity-0' : 'group-hover:scale-105'}`} />
              {p.images[1] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.images[1].url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-0 transition duration-700 group-hover:opacity-100" />}
            </>
          ) : <Placeholder />}
        </Link>
        <div className="absolute left-3 top-3 flex flex-col gap-1">
          {soldOut && <span className="bg-espresso px-2 py-1 text-[10px] uppercase tracking-widest text-ivory">Sold out</span>}
          {onSale && !soldOut && <span className="bg-gold px-2 py-1 text-[10px] uppercase tracking-widest text-espresso">Sale</span>}
          {p.badges?.map((b) => <span key={b} className="bg-white px-2 py-1 text-[10px] uppercase tracking-widest text-espresso">{b}</span>)}
        </div>
        <button aria-label={faved ? 'Remove from wishlist' : 'Add to wishlist'} aria-pressed={faved} onClick={() => toggleWish(p._id)} className="absolute right-3 top-3 rounded-full bg-white/90 p-2 transition hover:bg-white">
          <Heart size={16} className={faved ? 'fill-gold text-gold' : 'text-espresso'} />
        </button>
        {!soldOut && hasPrice && (
          multi
            ? <Link href={`/products/${p.slug}`} className="absolute inset-x-0 bottom-0 translate-y-full bg-espresso/95 py-3 text-center text-[11px] uppercase tracking-luxe text-ivory transition group-hover:translate-y-0 focus:translate-y-0">Choose options</Link>
            : <button onClick={() => addToCart(p, first)} className="absolute inset-x-0 bottom-0 translate-y-full bg-espresso/95 py-3 text-[11px] uppercase tracking-luxe text-ivory transition group-hover:translate-y-0 focus:translate-y-0">Quick add</button>
        )}
      </div>
      <div className="pt-4 text-center">
        <h3 className="font-serif text-xl"><Link href={`/products/${p.slug}`}>{p.name}</Link></h3>
        {p.shortDescription && <p className="mt-1 line-clamp-1 text-xs text-ink/60">{p.shortDescription}</p>}
        {hasPrice ? (
          <p className="mt-2 text-sm">
            {multiPrice && <span className="text-ink/60">From </span>}
            <span className="text-espresso">{inr(fromPrice)}</span>
            {onSale && !multi && <span className="ml-2 text-ink/40 line-through">{inr(first.compareAtPrice)}</span>}
          </p>
        ) : <p className="mt-2 text-[11px] uppercase tracking-widest text-gold">{PRICE_SOON}</p>}
        {p.ratingCount > 0 && <p className="mt-1 text-xs text-gold">★ {p.ratingAvg} <span className="text-ink/50">({p.ratingCount})</span></p>}
      </div>
    </article>
  );
}
