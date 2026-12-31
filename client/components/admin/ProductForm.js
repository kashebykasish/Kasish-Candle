'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useStore } from '@/context/Providers';
import { Card, Field, Toggle, btnGhost, btnPrimary, errMsg, inputCls, uploadImages, useLoad } from './ui';

const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
const blankVariant = () => ({ name: '', sku: '', price: 0, compareAtPrice: '', stock: 0, lowStockThreshold: 5, isActive: true });

function toForm(p) {
  if (!p) {
    return { name: '', category: '', shortDescription: '', description: '', fragranceFamily: '', top: '', middle: '', base: '', waxType: '', netWeight: '', burnTime: '',
      careInstructions: '', badges: '', images: [], variants: [blankVariant()], specifications: [], isPublished: false, isFeatured: false, isBestSeller: false, seoTitle: '', seoDescription: '' };
  }
  return {
    name: p.name, category: p.category?._id || p.category, shortDescription: p.shortDescription || '', description: p.description || '', fragranceFamily: p.fragranceFamily || '',
    top: (p.fragranceNotes?.top || []).join(', '), middle: (p.fragranceNotes?.middle || []).join(', '), base: (p.fragranceNotes?.base || []).join(', '),
    waxType: p.waxType || '', netWeight: p.netWeight || '', burnTime: p.burnTime || '', careInstructions: p.careInstructions || '', badges: (p.badges || []).join(', '),
    images: p.images.map(({ url, publicId, alt }) => ({ url, publicId, alt: alt || '' })),
    variants: p.variants.map((v) => ({ _id: v._id, name: v.name, sku: v.sku || '', price: v.price, compareAtPrice: v.compareAtPrice ?? '', stock: v.stock, lowStockThreshold: v.lowStockThreshold ?? 5, isActive: v.isActive, attributes: v.attributes })),
    specifications: p.specifications || [], isPublished: p.isPublished, isFeatured: p.isFeatured, isBestSeller: p.isBestSeller,
    seoTitle: p.seo?.title || '', seoDescription: p.seo?.description || '',
  };
}

export default function ProductForm({ product }) {
  const router = useRouter();
  const { toast } = useStore();
  const { data: cats } = useLoad('/categories?all=1');
  const [f, setF] = useState(() => toForm(product));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imgUrl, setImgUrl] = useState('');
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const setVar = (i, k, v) => setF({ ...f, variants: f.variants.map((x, n) => (n === i ? { ...x, [k]: v } : x)) });
  const moveImg = (i, d) => { const a = [...f.images]; [a[i], a[i + d]] = [a[i + d], a[i]]; setF({ ...f, images: a }); };

  const onUpload = async (e) => {
    if (!e.target.files?.length) return;
    setUploading(true);
    try { const imgs = await uploadImages(e.target.files); setF((s) => ({ ...s, images: [...s.images, ...imgs.map((i) => ({ ...i, alt: s.name }))] })); }
    catch (er) { toast(er.message, 'error'); }
    setUploading(false); e.target.value = '';
  };
  const addUrl = () => {
    try { new URL(imgUrl); } catch { toast('Enter a valid image URL starting with https://', 'error'); return; }
    setF({ ...f, images: [...f.images, { url: imgUrl.trim(), alt: f.name }] }); setImgUrl('');
  };

  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (!f.category) return setError('Choose a category');
    if (!f.variants.length) return setError('Add at least one size/option');
    const body = {
      name: f.name, category: f.category, shortDescription: f.shortDescription, description: f.description, fragranceFamily: f.fragranceFamily,
      fragranceNotes: { top: list(f.top), middle: list(f.middle), base: list(f.base) }, waxType: f.waxType, netWeight: f.netWeight, burnTime: f.burnTime,
      careInstructions: f.careInstructions, badges: list(f.badges), images: f.images, specifications: f.specifications.filter((s) => s.label && s.value),
      isPublished: f.isPublished, isFeatured: f.isFeatured, isBestSeller: f.isBestSeller, seo: { title: f.seoTitle || undefined, description: f.seoDescription || undefined },
      variants: f.variants.map((v) => ({
        ...(v._id ? { _id: v._id } : {}), name: v.name, sku: v.sku || undefined, attributes: v.attributes,
        price: Number(v.price) || 0, compareAtPrice: v.compareAtPrice === '' || v.compareAtPrice == null ? null : Number(v.compareAtPrice),
        stock: Number(v.stock) || 0, lowStockThreshold: Number(v.lowStockThreshold) || 0, isActive: v.isActive,
      })),
    };
    setBusy(true);
    try {
      if (product) { const r = await api(`/products/${product._id}`, { method: 'PUT', body }); setF(toForm(r.product)); toast('Product saved'); }
      else { const r = await api('/products', { method: 'POST', body }); toast('Product created'); router.replace(`/admin/products/${r.product._id}`); }
    } catch (er) { setError(errMsg(er)); }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="grid gap-6 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        <Card title="Basic details">
          <div className="grid gap-4">
            <Field label="Product name *"><input required className={inputCls} value={f.name} onChange={set('name')} /></Field>
            <Field label="Short description" hint="Shown on product cards (max 300 characters)"><input maxLength={300} className={inputCls} value={f.shortDescription} onChange={set('shortDescription')} /></Field>
            <Field label="Full description"><textarea rows={6} className={inputCls} value={f.description} onChange={set('description')} /></Field>
          </div>
        </Card>

        <Card title="Images" actions={<span className="text-[11px] text-ink/50">First image is the main image; second shows on hover</span>}>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
            {f.images.map((im, i) => (
              <div key={i} className="group relative aspect-square overflow-hidden rounded border border-beige bg-beige/30">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={im.url} alt={im.alt} className="h-full w-full object-cover" />
                {i === 0 && <span className="absolute left-1 top-1 rounded bg-espresso px-1.5 py-0.5 text-[10px] text-ivory">Main</span>}
                <div className="absolute inset-x-0 bottom-0 flex justify-between bg-white/90 p-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                  <button type="button" aria-label="Move left" disabled={i === 0} onClick={() => moveImg(i, -1)} className="p-1 disabled:opacity-30"><ArrowUp size={14} className="-rotate-90" /></button>
                  <button type="button" aria-label="Remove image" onClick={() => setF({ ...f, images: f.images.filter((_, n) => n !== i) })} className="p-1 text-red-700"><Trash2 size={14} /></button>
                  <button type="button" aria-label="Move right" disabled={i === f.images.length - 1} onClick={() => moveImg(i, 1)} className="p-1 disabled:opacity-30"><ArrowDown size={14} className="-rotate-90" /></button>
                </div>
              </div>
            ))}
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded border border-dashed border-beige text-xs text-ink/60 hover:border-gold">
              <ImagePlus size={20} />{uploading ? 'Uploading…' : 'Upload'}
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={onUpload} disabled={uploading} />
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <input aria-label="Image URL" placeholder="…or paste an image URL (https://…)" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} className={inputCls} />
            <button type="button" onClick={addUrl} className={btnGhost}>Add</button>
          </div>
          <p className="mt-2 text-[11px] text-ink/50">Uploads need Cloudinary keys in server/.env. Until then, paste image links. JPEG, PNG or WebP, up to 5 MB.</p>
        </Card>

        <Card title="Sizes / options & prices" actions={<button type="button" onClick={() => setF({ ...f, variants: [...f.variants, blankVariant()] })} className="flex items-center gap-1 text-xs underline"><Plus size={14} /> Add option</button>}>
          <p className="mb-3 text-[11px] text-ink/60">Leave the price at <strong>0</strong> if it is not decided yet. The store will show “Price coming soon” and customers cannot buy that option.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wider text-ink/50"><tr><th className="pb-2 pr-2">Option name *</th><th className="pb-2 pr-2">SKU</th><th className="pb-2 pr-2">Price ₹</th><th className="pb-2 pr-2">Original ₹</th><th className="pb-2 pr-2">Stock</th><th className="pb-2 pr-2">Low alert</th><th className="pb-2 pr-2">Active</th><th /></tr></thead>
              <tbody>
                {f.variants.map((v, i) => (
                  <tr key={v._id || i}>
                    <td className="py-1 pr-2"><input required aria-label="Option name" placeholder="e.g. 200 g" className={inputCls} value={v.name} onChange={(e) => setVar(i, 'name', e.target.value)} /></td>
                    <td className="py-1 pr-2"><input aria-label="SKU" className={inputCls} value={v.sku} onChange={(e) => setVar(i, 'sku', e.target.value)} /></td>
                    <td className="py-1 pr-2"><input aria-label="Price" type="number" min="0" step="1" className={inputCls} value={v.price} onChange={(e) => setVar(i, 'price', e.target.value)} /></td>
                    <td className="py-1 pr-2"><input aria-label="Original price (for discounts)" type="number" min="0" step="1" placeholder="—" className={inputCls} value={v.compareAtPrice} onChange={(e) => setVar(i, 'compareAtPrice', e.target.value)} /></td>
                    <td className="py-1 pr-2"><input aria-label="Stock" type="number" min="0" step="1" className={inputCls} value={v.stock} onChange={(e) => setVar(i, 'stock', e.target.value)} /></td>
                    <td className="py-1 pr-2"><input aria-label="Low stock alert" type="number" min="0" step="1" className={inputCls} value={v.lowStockThreshold} onChange={(e) => setVar(i, 'lowStockThreshold', e.target.value)} /></td>
                    <td className="py-1 pr-2"><Toggle checked={v.isActive} onChange={(x) => setVar(i, 'isActive', x)} /></td>
                    <td className="py-1"><button type="button" aria-label="Remove option" disabled={f.variants.length === 1} onClick={() => setF({ ...f, variants: f.variants.filter((_, n) => n !== i) })} className="p-2 text-red-700 disabled:opacity-30"><Trash2 size={15} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-ink/50">“Original ₹” is optional. Fill it only for a discount; it shows crossed out next to the price.</p>
        </Card>

        <Card title="Fragrance & specifications">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Top notes" hint="Comma separated"><input className={inputCls} value={f.top} onChange={set('top')} /></Field>
            <Field label="Heart notes"><input className={inputCls} value={f.middle} onChange={set('middle')} /></Field>
            <Field label="Base notes"><input className={inputCls} value={f.base} onChange={set('base')} /></Field>
            <Field label="Fragrance family" hint="Used for shop filters, e.g. Woody"><input className={inputCls} value={f.fragranceFamily} onChange={set('fragranceFamily')} /></Field>
            <Field label="Wax type"><input className={inputCls} value={f.waxType} onChange={set('waxType')} /></Field>
            <Field label="Net weight"><input className={inputCls} value={f.netWeight} onChange={set('netWeight')} /></Field>
            <Field label="Burn time" hint="Only if tested and verified"><input className={inputCls} value={f.burnTime} onChange={set('burnTime')} /></Field>
          </div>
          <div className="mt-4">
            <p className="mb-1 text-xs font-medium text-espresso/80">Extra specifications</p>
            {f.specifications.map((s, i) => (
              <div key={i} className="mb-2 flex gap-2">
                <input aria-label="Specification label" placeholder="Label" className={inputCls} value={s.label} onChange={(e) => setF({ ...f, specifications: f.specifications.map((x, n) => (n === i ? { ...x, label: e.target.value } : x)) })} />
                <input aria-label="Specification value" placeholder="Value" className={inputCls} value={s.value} onChange={(e) => setF({ ...f, specifications: f.specifications.map((x, n) => (n === i ? { ...x, value: e.target.value } : x)) })} />
                <button type="button" aria-label="Remove" onClick={() => setF({ ...f, specifications: f.specifications.filter((_, n) => n !== i) })} className="p-2 text-red-700"><Trash2 size={15} /></button>
              </div>
            ))}
            <button type="button" onClick={() => setF({ ...f, specifications: [...f.specifications, { label: '', value: '' }] })} className="text-xs underline">+ Add specification</button>
          </div>
          <Field label="Candle care instructions" className="mt-4"><textarea rows={3} className={inputCls} value={f.careInstructions} onChange={set('careInstructions')} /></Field>
        </Card>
      </div>

      <div className="space-y-6">
        <Card title="Visibility">
          <div className="space-y-4">
            <Toggle checked={f.isPublished} onChange={set('isPublished')} label="Published" hint="Visible in the store" />
            <Toggle checked={f.isFeatured} onChange={set('isFeatured')} label="Featured" />
            <Toggle checked={f.isBestSeller} onChange={set('isBestSeller')} label="Best seller" hint="Shown in the home page Best sellers section" />
          </div>
        </Card>
        <Card title="Organisation">
          <div className="space-y-4">
            <Field label="Category *">
              <select required className={inputCls} value={f.category} onChange={set('category')}>
                <option value="">Choose…</option>{(cats?.categories || []).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Badges" hint="Comma separated, max 4 (e.g. New, Limited)"><input className={inputCls} value={f.badges} onChange={set('badges')} /></Field>
          </div>
        </Card>
        <Card title="Search engine (SEO)">
          <div className="space-y-4">
            <Field label="Page title" hint="Max 70 characters"><input maxLength={70} className={inputCls} value={f.seoTitle} onChange={set('seoTitle')} /></Field>
            <Field label="Meta description" hint="Max 170 characters"><textarea maxLength={170} rows={3} className={inputCls} value={f.seoDescription} onChange={set('seoDescription')} /></Field>
          </div>
        </Card>
        {error && <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
        <div className="flex gap-2">
          <button disabled={busy} className={`${btnPrimary} flex-1`}>{busy ? 'Saving…' : product ? 'Save changes' : 'Create product'}</button>
          <Link href="/admin/products" className={btnGhost}>Cancel</Link>
        </div>
        {product?.slug && <Link href={`/products/${product.slug}`} target="_blank" className="block text-center text-xs underline">View in store</Link>}
      </div>
    </form>
  );
}
