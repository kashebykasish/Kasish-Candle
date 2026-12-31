'use client';
import { useState } from 'react';
import { api, inr } from '@/lib/api';
import { useStore } from '@/context/Providers';
import { Badge, Card, Empty, ErrorText, Field, Loading, PageHeader, Toggle, btnDanger, btnGhost, btnPrimary, date, errMsg, inputCls, useLoad } from '@/components/admin/ui';

const blank = { code: '', description: '', type: 'percentage', value: '', maxDiscount: '', minOrderValue: '', expiresAt: '', usageLimit: '', perUserLimit: 1, isActive: true };
const num = (v) => (v === '' || v == null ? null : Number(v));
const toBody = (c) => ({
  code: c.code, description: c.description || undefined, type: c.type, value: Number(c.value), maxDiscount: num(c.maxDiscount),
  minOrderValue: Number(c.minOrderValue) || 0, expiresAt: c.expiresAt || null, usageLimit: num(c.usageLimit), perUserLimit: Number(c.perUserLimit) || 0, isActive: c.isActive,
});

export default function Coupons() {
  const { toast } = useStore();
  const { data, error, loading, reload } = useLoad('/admin/coupons');
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      await api(f._id ? `/admin/coupons/${f._id}` : '/admin/coupons', { method: f._id ? 'PUT' : 'POST', body: toBody(f) });
      toast('Coupon saved'); setF(null); reload();
    } catch (er) { toast(errMsg(er), 'error'); }
    setBusy(false);
  };
  const toggle = async (c, isActive) => {
    try { await api(`/admin/coupons/${c._id}`, { method: 'PUT', body: toBody({ ...c, expiresAt: c.expiresAt?.slice(0, 10), isActive }) }); reload(); } catch (er) { toast(errMsg(er), 'error'); }
  };
  const remove = async (c) => {
    if (!confirm(`Delete coupon ${c.code}?`)) return;
    try { await api(`/admin/coupons/${c._id}`, { method: 'DELETE' }); toast('Coupon deleted'); reload(); } catch (er) { toast(errMsg(er), 'error'); }
  };
  const edit = (c) => setF({ ...blank, ...c, maxDiscount: c.maxDiscount ?? '', usageLimit: c.usageLimit ?? '', expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : '' });

  return (
    <>
      <PageHeader title="Coupons" actions={!f && <button onClick={() => setF(blank)} className={btnPrimary}>Create coupon</button>} />
      {f && (
        <Card title={f._id ? `Edit ${f.code}` : 'New coupon'} className="mb-6">
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Code *"><input required minLength={3} className={`${inputCls} uppercase`} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} /></Field>
            <Field label="Type"><select className={inputCls} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="percentage">Percentage %</option><option value="fixed">Fixed amount ₹</option></select></Field>
            <Field label={f.type === 'percentage' ? 'Discount % *' : 'Discount ₹ *'}><input required type="number" min="1" max={f.type === 'percentage' ? 100 : undefined} className={inputCls} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
            {f.type === 'percentage' && <Field label="Max discount ₹" hint="Optional cap"><input type="number" min="0" className={inputCls} value={f.maxDiscount} onChange={(e) => setF({ ...f, maxDiscount: e.target.value })} /></Field>}
            <Field label="Minimum order ₹"><input type="number" min="0" className={inputCls} value={f.minOrderValue} onChange={(e) => setF({ ...f, minOrderValue: e.target.value })} /></Field>
            <Field label="Expires on" hint="Empty = never"><input type="date" className={inputCls} value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} /></Field>
            <Field label="Total uses" hint="Empty = unlimited"><input type="number" min="0" className={inputCls} value={f.usageLimit} onChange={(e) => setF({ ...f, usageLimit: e.target.value })} /></Field>
            <Field label="Uses per customer" hint="0 = unlimited"><input type="number" min="0" className={inputCls} value={f.perUserLimit} onChange={(e) => setF({ ...f, perUserLimit: e.target.value })} /></Field>
            <Field label="Description" className="sm:col-span-2"><input className={inputCls} value={f.description || ''} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
            <div className="flex items-end"><Toggle checked={f.isActive} onChange={(v) => setF({ ...f, isActive: v })} label="Active" /></div>
            <div className="flex items-end justify-end gap-2"><button type="button" onClick={() => setF(null)} className={btnGhost}>Cancel</button><button disabled={busy} className={btnPrimary}>Save</button></div>
          </form>
        </Card>
      )}
      <Card pad={false}>
        {loading ? <div className="p-4"><Loading /></div> : error ? <div className="p-4"><ErrorText>{error}</ErrorText></div> : !data.coupons.length ? <Empty>No coupons yet.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-ivory/60 text-left text-xs uppercase tracking-wider text-ink/50"><tr><th className="px-4 py-3">Code</th><th className="px-3 py-3">Discount</th><th className="px-3 py-3">Min order</th><th className="px-3 py-3">Used</th><th className="px-3 py-3">Expires</th><th className="px-3 py-3">Active</th><th className="px-4 py-3" /></tr></thead>
              <tbody>
                {data.coupons.map((c) => {
                  const expired = c.expiresAt && new Date(c.expiresAt) < new Date();
                  return (
                    <tr key={c._id} className="border-t border-beige/50">
                      <td className="px-4 py-3 font-medium">{c.code}{c.description && <span className="block text-xs font-normal text-ink/50">{c.description}</span>}</td>
                      <td className="px-3 py-3">{c.type === 'percentage' ? `${c.value}%${c.maxDiscount ? ` (max ${inr(c.maxDiscount)})` : ''}` : inr(c.value)}</td>
                      <td className="px-3 py-3">{c.minOrderValue ? inr(c.minOrderValue) : '—'}</td>
                      <td className="px-3 py-3">{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
                      <td className="px-3 py-3">{c.expiresAt ? <>{date(c.expiresAt)} {expired && <Badge tone="red">expired</Badge>}</> : 'Never'}</td>
                      <td className="px-3 py-3"><Toggle checked={c.isActive} onChange={(v) => toggle(c, v)} /></td>
                      <td className="px-4 py-3"><div className="flex justify-end gap-2"><button onClick={() => edit(c)} className={`${btnGhost} !px-3 !py-1.5 text-xs`}>Edit</button><button onClick={() => remove(c)} className={`${btnDanger} !px-3 !py-1.5 text-xs`}>Delete</button></div></td>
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
