'use client';
import { useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { api } from '@/lib/api';
import { useStore } from '@/context/Providers';
import { Badge, Card, Empty, ErrorText, Field, Loading, PageHeader, Toggle, btnDanger, btnGhost, btnPrimary, errMsg, inputCls, uploadImages, useLoad } from '@/components/admin/ui';

const blank = { name: '', description: '', order: 0, isActive: true, image: null };

function CategoryEditor({ initial, onSaved, onCancel }) {
  const { toast } = useStore();
  const [f, setF] = useState(initial || blank);
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    const body = { name: f.name, description: f.description, order: Number(f.order) || 0, isActive: f.isActive, image: f.image?.url ? { url: f.image.url, publicId: f.image.publicId, alt: f.image.alt || f.name } : null };
    try {
      await api(f._id ? `/categories/${f._id}` : '/categories', { method: f._id ? 'PUT' : 'POST', body });
      toast('Category saved'); onSaved();
    } catch (er) { toast(errMsg(er), 'error'); }
    setBusy(false);
  };
  const upload = async (e) => {
    if (!e.target.files?.length) return;
    try { const [img] = await uploadImages(e.target.files, 'categories'); setF({ ...f, image: img }); } catch (er) { toast(er.message, 'error'); }
  };
  return (
    <form onSubmit={save} className="grid gap-4 rounded border border-gold/40 bg-ivory/40 p-4 md:grid-cols-[120px_1fr]">
      <div className="aspect-[3/4] overflow-hidden rounded bg-beige/40">{f.image?.url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={f.image.url} alt="" className="h-full w-full object-cover" />}</div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name *"><input required className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Display order" hint="Lower numbers show first"><input type="number" className={inputCls} value={f.order} onChange={(e) => setF({ ...f, order: e.target.value })} /></Field>
        <Field label="Description" className="sm:col-span-2"><input className={inputCls} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Image URL" className="sm:col-span-2">
          <div className="flex gap-2">
            <input className={inputCls} placeholder="https://…" value={f.image?.url || ''} onChange={(e) => setF({ ...f, image: e.target.value ? { url: e.target.value } : null })} />
            <label className={`${btnGhost} cursor-pointer`}><ImagePlus size={15} /> Upload<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={upload} /></label>
          </div>
        </Field>
        <Toggle checked={f.isActive} onChange={(v) => setF({ ...f, isActive: v })} label="Visible in store" />
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={onCancel} className={btnGhost}>Cancel</button><button disabled={busy} className={btnPrimary}>{busy ? 'Saving…' : 'Save'}</button></div>
      </div>
    </form>
  );
}

export default function Categories() {
  const { toast } = useStore();
  const { data, error, loading, reload } = useLoad('/categories?all=1');
  const [editing, setEditing] = useState(null); // 'new' | id
  const remove = async (c) => {
    if (!confirm(`Delete category "${c.name}"?`)) return;
    try { await api(`/categories/${c._id}`, { method: 'DELETE' }); toast('Category deleted'); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  };
  const done = () => { setEditing(null); reload(); };
  return (
    <>
      <PageHeader title="Categories" subtitle="Collections shown in the store menu and home page" actions={<button onClick={() => setEditing('new')} className={btnPrimary}>Add category</button>} />
      <Card>
        {editing === 'new' && <div className="mb-4"><CategoryEditor onSaved={done} onCancel={() => setEditing(null)} /></div>}
        {loading ? <Loading /> : error ? <ErrorText>{error}</ErrorText> : !data.categories.length ? <Empty>No categories yet.</Empty> : (
          <ul className="divide-y divide-beige/60">
            {data.categories.map((c) => (
              <li key={c._id} className="py-3">
                {editing === c._id ? <CategoryEditor initial={c} onSaved={done} onCancel={() => setEditing(null)} /> : (
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="h-14 w-11 shrink-0 overflow-hidden rounded bg-beige/40">{c.image?.url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={c.image.url} alt="" className="h-full w-full object-cover" />}</span>
                    <div className="min-w-[160px] flex-1"><p className="font-medium">{c.name}</p><p className="text-xs text-ink/50">/shop/{c.slug} · order {c.order}</p></div>
                    <span className="text-sm text-ink/60">{c.productCount} published</span>
                    {c.isActive ? <Badge tone="green">Visible</Badge> : <Badge>Hidden</Badge>}
                    <div className="flex gap-2"><button onClick={() => setEditing(c._id)} className={`${btnGhost} !px-3 !py-1.5 text-xs`}>Edit</button><button onClick={() => remove(c)} className={`${btnDanger} !px-3 !py-1.5 text-xs`}>Delete</button></div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
