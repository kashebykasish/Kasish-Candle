'use client';
import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SlidersHorizontal, X } from 'lucide-react';
import { api } from '@/lib/api';
import { startProgress } from '@/lib/navProgress';
import ProductCard from './ProductCard';
import { EmptyState, ProductSkeletons } from './ui';

export default function ShopView({ category, categories = [], families = [], hasPrices = true }) {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [price, setPrice] = useState({ min: sp.get('minPrice') || '', max: sp.get('maxPrice') || '' });

  const query = sp.toString();
  useEffect(() => {
    let live = true;
    setData(null); setError('');
    const params = new URLSearchParams(query);
    if (category) params.set('category', category);
    params.set('limit', '12');
    api(`/products?${params}`).then((d) => live && setData(d)).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [query, category]);

  const set = useCallback((k, v) => {
    const p = new URLSearchParams(sp.toString());
    if (v === '' || v == null) p.delete(k); else p.set(k, v);
    if (k !== 'page') p.delete('page');
    startProgress();
    router.push(`${path}?${p}`, { scroll: false });
  }, [sp, router, path]);

  const toggleFamily = (f) => {
    const cur = (sp.get('fragrance') || '').split(',').filter(Boolean);
    set('fragrance', (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]).join(','));
  };
  const activeFamilies = (sp.get('fragrance') || '').split(',').filter(Boolean);

  const filters = (
    <div className="space-y-8 text-sm">
      {!category && categories.length > 0 && (
        <div><h3 className="label">Category</h3>
          {categories.map((c) => {
            const cur = (sp.get('category') || '').split(',').filter(Boolean);
            const on = cur.includes(c.slug);
            return <label key={c._id} className="flex cursor-pointer items-center gap-2 py-1"><input type="checkbox" checked={on} onChange={() => set('category', (on ? cur.filter((x) => x !== c.slug) : [...cur, c.slug]).join(','))} className="accent-espresso" />{c.name}</label>;
          })}
        </div>
      )}
      {families.length > 0 && (
        <div><h3 className="label">Fragrance family</h3>
          {families.map((f) => <label key={f} className="flex cursor-pointer items-center gap-2 py-1"><input type="checkbox" checked={activeFamilies.includes(f)} onChange={() => toggleFamily(f)} className="accent-espresso" />{f}</label>)}
        </div>
      )}
      {hasPrices && <div><h3 className="label">Price (₹)</h3>
        <div className="flex items-center gap-2">
          <input aria-label="Minimum price" inputMode="numeric" placeholder="Min" value={price.min} onChange={(e) => setPrice({ ...price, min: e.target.value })} className="input !py-2" />
          <input aria-label="Maximum price" inputMode="numeric" placeholder="Max" value={price.max} onChange={(e) => setPrice({ ...price, max: e.target.value })} className="input !py-2" />
        </div>
        <button className="btn-outline mt-3 !px-4 !py-2" onClick={() => { const p = new URLSearchParams(sp.toString()); price.min ? p.set('minPrice', price.min) : p.delete('minPrice'); price.max ? p.set('maxPrice', price.max) : p.delete('maxPrice'); p.delete('page'); router.push(`${path}?${p}`, { scroll: false }); }}>Apply</button>
      </div>}
      <div><h3 className="label">Availability</h3>
        {[['', 'All'], ['in-stock', 'In stock'], ['out-of-stock', 'Sold out']].map(([v, l]) => (
          <label key={l} className="flex cursor-pointer items-center gap-2 py-1"><input type="radio" name="avail" checked={(sp.get('availability') || '') === v} onChange={() => set('availability', v)} className="accent-espresso" />{l}</label>
        ))}
      </div>
      {query && <button className="text-xs uppercase tracking-widest text-gold underline" onClick={() => { setPrice({ min: '', max: '' }); router.push(path); }}>Clear all filters</button>}
    </div>
  );

  const page = Number(sp.get('page') || 1);
  return (
    <div className="container-x py-12">
      <div className="mb-8 flex items-center justify-between gap-4 border-b border-beige pb-4">
        <button className="flex items-center gap-2 text-xs uppercase tracking-luxe lg:hidden" onClick={() => setDrawer(true)}><SlidersHorizontal size={16} /> Filters</button>
        <p className="hidden text-sm text-ink/60 lg:block" aria-live="polite">{data ? `${data.total} product${data.total === 1 ? '' : 's'}` : ' '}</p>
        <label className="flex items-center gap-2 text-xs uppercase tracking-widest">Sort
          <select value={sp.get('sort') || 'newest'} onChange={(e) => set('sort', e.target.value)} className="border border-beige bg-white px-3 py-2 text-sm normal-case tracking-normal">
            <option value="newest">Newest</option><option value="popularity">Popularity</option>{hasPrices && <><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></>}
          </select>
        </label>
      </div>
      <div className="grid gap-12 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">{filters}</aside>
        {drawer && (
          <div className="fixed inset-0 z-[70] bg-espresso/50 lg:hidden" onClick={() => setDrawer(false)}>
            <div className="h-full w-[85%] max-w-sm overflow-y-auto bg-ivory p-6" role="dialog" aria-label="Filters" onClick={(e) => e.stopPropagation()}>
              <div className="mb-6 flex items-center justify-between"><h2 className="text-2xl">Filters</h2><button aria-label="Close filters" onClick={() => setDrawer(false)}><X /></button></div>
              {filters}<button className="btn-primary mt-8 w-full" onClick={() => setDrawer(false)}>Show results</button>
            </div>
          </div>
        )}
        <div>
          {error && <p className="py-10 text-center text-sm text-red-700">{error}</p>}
          {!data && !error && <ProductSkeletons n={8} />}
          {data && data.products.length === 0 && (
            <EmptyState title={query ? 'No products match your filters' : 'This collection is coming soon'} text={query ? 'Try removing a filter or searching for something else.' : 'We are still preparing this collection. Please check back soon.'} cta={query ? ['Clear filters', path] : ['Back to home', '/']} />
          )}
          {data && data.products.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 xl:grid-cols-3">{data.products.map((p) => <ProductCard key={p._id} product={p} />)}</div>
              {data.pages > 1 && (
                <nav aria-label="Pagination" className="mt-14 flex items-center justify-center gap-6 text-xs uppercase tracking-luxe">
                  <button disabled={page <= 1} onClick={() => set('page', page - 1)} className="disabled:opacity-30">← Prev</button>
                  <span>{page} / {data.pages}</span>
                  <button disabled={page >= data.pages} onClick={() => set('page', page + 1)} className="disabled:opacity-30">Next →</button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
