'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useStore } from '@/context/Providers';
import { Badge, Card, Empty, ErrorText, Loading, PageHeader, btnGhost, dateTime, errMsg, inputCls, useLoad } from '@/components/admin/ui';

const REASONS = { order_placed: 'Order placed', order_cancelled: 'Order cancelled', payment_failed: 'Payment failed', manual_adjustment: 'Manual adjustment', restock: 'Restock', return: 'Return', initial: 'Initial' };

function Adjust({ row, onDone }) {
  const { toast } = useStore();
  const [change, setChange] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault();
    const n = parseInt(change, 10);
    if (!n) return;
    setBusy(true);
    try { await api(`/admin/inventory/${row.productId}/adjust`, { method: 'POST', body: { variantId: row.variantId, change: n, note: 'Adjusted in admin' } }); toast('Stock updated'); setChange(''); onDone(); }
    catch (er) { toast(errMsg(er), 'error'); }
    setBusy(false);
  };
  return (
    <form onSubmit={go} className="flex items-center gap-2">
      <input aria-label={`Change stock for ${row.name} ${row.variant}`} type="number" placeholder="+10 / -2" value={change} onChange={(e) => setChange(e.target.value)} className={`${inputCls} w-24`} />
      <button disabled={busy || !change} className={`${btnGhost} !px-3 !py-1.5 text-xs`}>Apply</button>
    </form>
  );
}

export default function Inventory() {
  const { data, error, loading, reload } = useLoad('/admin/inventory');
  const [lowOnly, setLowOnly] = useState(false);
  if (loading) return <Loading />;
  if (error) return <ErrorText>{error}</ErrorText>;
  const rows = data.rows.filter((r) => !lowOnly || r.low);
  return (
    <>
      <PageHeader title="Inventory" subtitle="Stock for every size/option. Orders reduce stock automatically; cancellations restore it."
        actions={<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} className="accent-espresso" /> Low stock only</label>} />
      <div className="grid gap-6 xl:grid-cols-3">
        <Card pad={false} className="xl:col-span-2">
          {!rows.length ? <Empty>{lowOnly ? 'Nothing is low on stock.' : 'No products yet.'}</Empty> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead className="bg-ivory/60 text-left text-xs uppercase tracking-wider text-ink/50"><tr><th className="px-4 py-3">Product</th><th className="px-3 py-3">SKU</th><th className="px-3 py-3">In stock</th><th className="px-4 py-3">Adjust</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.variantId} className="border-t border-beige/50">
                      <td className="px-4 py-3"><Link href={`/admin/products/${r.productId}`} className="hover:underline">{r.name}</Link><span className="block text-xs text-ink/50">{r.variant}{!r.isPublished && ' · unpublished'}</span></td>
                      <td className="px-3 py-3 text-ink/60">{r.sku || '—'}</td>
                      <td className="px-3 py-3">{r.stock === 0 ? <Badge tone="red">0</Badge> : r.low ? <Badge tone="gold">{r.stock}</Badge> : r.stock}</td>
                      <td className="px-4 py-3"><Adjust row={r} onDone={reload} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title="Recent stock changes">
          {!data.logs.length ? <p className="text-sm text-ink/50">No changes yet.</p> : (
            <ul className="space-y-3 text-sm">
              {data.logs.map((l) => (
                <li key={l._id} className="flex justify-between gap-3">
                  <span>{l.product?.name || 'Deleted product'}<span className="block text-xs text-ink/50">{REASONS[l.reason]} · {dateTime(l.createdAt)}</span></span>
                  <span className={l.change > 0 ? 'text-green-700' : 'text-red-700'}>{l.change > 0 ? '+' : ''}{l.change}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
