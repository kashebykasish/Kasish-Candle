'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { api, inr } from '@/lib/api';
import { useStore } from '@/context/Providers';
import { Badge, Card, Empty, ErrorText, Loading, PageHeader, Toggle, btnDanger, btnPrimary, errMsg, inputCls, useLoad } from '@/components/admin/ui';

export default function Products() {
  const { toast } = useStore();
  const { data, error, loading, reload } = useLoad('/products?admin=1&limit=100&sort=newest');
  const { data: cats } = useLoad('/categories?all=1');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');

  const list = useMemo(() => (data?.products || []).filter((p) =>
    (!q || p.name.toLowerCase().includes(q.toLowerCase())) && (!cat || p.category?._id === cat)), [data, q, cat]);

  const patch = async (p, body, msg) => {
    try { await api(`/products/${p._id}`, { method: 'PUT', body }); toast(msg); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  };
  const remove = async (p) => {
    if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try { await api(`/products/${p._id}`, { method: 'DELETE' }); toast('Product deleted'); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  };

  return (
    <>
      <PageHeader title="Products" subtitle={data ? `${data.total} products` : ''} actions={<Link href="/admin/products/new" className={btnPrimary}><Plus size={16} /> Add product</Link>} />
      <Card pad={false}>
        <div className="flex flex-wrap gap-3 border-b border-beige/70 p-4">
          <div className="relative min-w-[200px] flex-1"><Search size={15} className="absolute left-3 top-2.5 text-ink/40" /><input aria-label="Search products" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputCls} pl-9`} /></div>
          <select aria-label="Filter by category" value={cat} onChange={(e) => setCat(e.target.value)} className={`${inputCls} w-auto`}>
            <option value="">All categories</option>{(cats?.categories || []).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </div>
        {loading ? <div className="p-4"><Loading /></div> : error ? <div className="p-4"><ErrorText>{error}</ErrorText></div> : !list.length ? <Empty>No products found.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-ivory/60 text-left text-xs uppercase tracking-wider text-ink/50">
                <tr><th className="px-4 py-3">Product</th><th className="px-3 py-3">Category</th><th className="px-3 py-3">Price</th><th className="px-3 py-3">Stock</th><th className="px-3 py-3">Published</th><th className="px-3 py-3">Featured</th><th className="px-3 py-3">Best seller</th><th className="px-4 py-3" /></tr>
              </thead>
              <tbody>
                {list.map((p) => {
                  const prices = p.variants.filter((v) => v.isActive && v.price > 0).map((v) => v.price);
                  return (
                    <tr key={p._id} className="border-t border-beige/50 align-middle">
                      <td className="px-4 py-3">
                        <Link href={`/admin/products/${p._id}`} className="flex items-center gap-3">
                          <span className="h-12 w-12 shrink-0 overflow-hidden rounded bg-beige/40">{p.images[0] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.images[0].url} alt="" className="h-full w-full object-cover" />}</span>
                          <span><span className="font-medium hover:underline">{p.name}</span><span className="block text-xs text-ink/50">{p.variants.length} option{p.variants.length > 1 ? 's' : ''}{p.isDemo && ' · sample'}</span></span>
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-ink/70">{p.category?.name}</td>
                      <td className="px-3 py-3">{prices.length ? (Math.min(...prices) === Math.max(...prices) ? inr(prices[0]) : `${inr(Math.min(...prices))} – ${inr(Math.max(...prices))}`) : <Badge tone="gold">Not set</Badge>}</td>
                      <td className="px-3 py-3">{p.totalStock > 0 ? p.totalStock : <Badge tone="red">Out</Badge>}</td>
                      <td className="px-3 py-3"><Toggle checked={p.isPublished} onChange={(v) => patch(p, { isPublished: v }, v ? 'Published' : 'Unpublished')} /></td>
                      <td className="px-3 py-3"><Toggle checked={p.isFeatured} onChange={(v) => patch(p, { isFeatured: v }, 'Saved')} /></td>
                      <td className="px-3 py-3"><Toggle checked={p.isBestSeller} onChange={(v) => patch(p, { isBestSeller: v }, 'Saved')} /></td>
                      <td className="px-4 py-3 text-right"><div className="flex justify-end gap-2"><Link href={`/admin/products/${p._id}`} className="rounded border border-beige px-3 py-1.5 text-xs hover:border-gold">Edit</Link><button onClick={() => remove(p)} className={`${btnDanger} !px-3 !py-1.5 text-xs`}>Delete</button></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
