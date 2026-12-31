'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useStore } from '@/context/Providers';
import { Badge, Card, Empty, ErrorText, Loading, PageHeader, Toggle, btnDanger, btnGhost, btnPrimary, date, errMsg, inputCls, useLoad } from '@/components/admin/ui';

const TONE = { pending: 'gold', approved: 'green', rejected: 'red' };

export default function Reviews() {
  const { toast } = useStore();
  const [status, setStatus] = useState('pending');
  const { data, error, loading, reload } = useLoad(`/admin/reviews${status ? `?status=${status}` : ''}`);
  const act = async (r, body, msg) => {
    try { await api(`/admin/reviews/${r._id}`, { method: 'PUT', body: { status: r.status, ...body } }); toast(msg); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  };
  const remove = async (r) => {
    if (!confirm('Delete this review permanently?')) return;
    await api(`/admin/reviews/${r._id}`, { method: 'DELETE' }); toast('Review deleted'); reload();
  };
  return (
    <>
      <PageHeader title="Reviews" subtitle="Reviews appear in the store only after you approve them. The home page shows approved, verified-purchase reviews only."
        actions={<select aria-label="Filter" value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputCls} w-auto`}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All</option></select>} />
      <Card>
        {loading ? <Loading /> : error ? <ErrorText>{error}</ErrorText> : !data.reviews.length ? <Empty>No {status} reviews.</Empty> : (
          <ul className="divide-y divide-beige/60">
            {data.reviews.map((r) => (
              <li key={r._id} className="py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="max-w-2xl">
                    <p className="text-gold" aria-label={`${r.rating} out of 5`}>{'★'.repeat(r.rating)}<span className="text-beige">{'★'.repeat(5 - r.rating)}</span> <Badge tone={TONE[r.status]}>{r.status}</Badge></p>
                    {r.title && <p className="mt-1 font-medium">{r.title}</p>}
                    <p className="mt-1 text-sm">{r.comment}</p>
                    <p className="mt-2 text-xs text-ink/50">{r.user?.name} ({r.user?.email}) on {r.product ? <Link href={`/products/${r.product.slug}`} target="_blank" className="underline">{r.product.name}</Link> : 'deleted product'} · {date(r.createdAt)}</p>
                  </div>
                  <div className="flex flex-col items-end gap-3">
                    <div className="flex gap-2">
                      {r.status !== 'approved' && <button onClick={() => act(r, { status: 'approved' }, 'Review approved')} className={`${btnPrimary} !px-3 !py-1.5 text-xs`}>Approve</button>}
                      {r.status !== 'rejected' && <button onClick={() => act(r, { status: 'rejected' }, 'Review rejected')} className={`${btnGhost} !px-3 !py-1.5 text-xs`}>Reject</button>}
                      <button onClick={() => remove(r)} className={`${btnDanger} !px-3 !py-1.5 text-xs`}>Delete</button>
                    </div>
                    <Toggle checked={r.isVerifiedPurchase} onChange={(v) => act(r, { isVerifiedPurchase: v }, 'Saved')} label="Verified purchase" hint="Set automatically when the reviewer has a delivered order" />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
