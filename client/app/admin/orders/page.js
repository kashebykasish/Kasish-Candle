'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { inr } from '@/lib/api';
import { Badge, Card, Empty, ErrorText, Loading, PageHeader, PAY_TONE, STATUS_TONE, STATUSES, dateTime, inputCls, useLoad } from '@/components/admin/ui';

function Orders() {
  const initial = useSearchParams().get('q') || '';
  const [status, setStatus] = useState('');
  const [q, setQ] = useState(initial);
  const [debounced, setDebounced] = useState(initial);
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setDebounced(q); setPage(1); }, 350); return () => clearTimeout(t); }, [q]);
  const params = new URLSearchParams({ page, limit: 20, ...(status && { status }), ...(debounced && { q: debounced }) });
  const { data, error, loading } = useLoad(`/admin/orders?${params}`);

  return (
    <>
      <PageHeader title="Orders" subtitle={data ? `${data.total} orders` : ''} />
      <Card pad={false}>
        <div className="flex flex-wrap gap-3 border-b border-beige/70 p-4">
          <div className="relative min-w-[220px] flex-1"><Search size={15} className="absolute left-3 top-2.5 text-ink/40" /><input aria-label="Search orders" placeholder="Order number, name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputCls} pl-9`} /></div>
          <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={`${inputCls} w-auto`}>
            <option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        {loading ? <div className="p-4"><Loading /></div> : error ? <div className="p-4"><ErrorText>{error}</ErrorText></div> : !data.orders.length ? <Empty>No orders found.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-ivory/60 text-left text-xs uppercase tracking-wider text-ink/50"><tr><th className="px-4 py-3">Order</th><th className="px-3 py-3">Date</th><th className="px-3 py-3">Customer</th><th className="px-3 py-3">Items</th><th className="px-3 py-3">Payment</th><th className="px-3 py-3">Status</th><th className="px-4 py-3 text-right">Total</th></tr></thead>
              <tbody>
                {data.orders.map((o) => (
                  <tr key={o._id} className="border-t border-beige/50 hover:bg-ivory/40">
                    <td className="px-4 py-3"><Link href={`/admin/orders/${o._id}`} className="font-medium underline">{o.orderNumber}</Link></td>
                    <td className="px-3 py-3 text-ink/60">{dateTime(o.createdAt)}</td>
                    <td className="px-3 py-3">{o.shippingAddress.fullName}<span className="block text-xs text-ink/50">{o.user ? 'Account' : 'Guest'} · {o.shippingAddress.phone}</span></td>
                    <td className="px-3 py-3">{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                    <td className="px-3 py-3"><span className="mr-1 text-xs uppercase text-ink/60">{o.payment.method}</span><Badge tone={PAY_TONE[o.payment.status]}>{o.payment.status}</Badge></td>
                    <td className="px-3 py-3"><Badge tone={STATUS_TONE[o.status]}>{o.status}</Badge></td>
                    <td className="px-4 py-3 text-right">{inr(o.pricing.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data?.pages > 1 && (
          <div className="flex items-center justify-center gap-4 border-t border-beige/70 p-3 text-sm">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="disabled:opacity-30">← Prev</button><span>{page} / {data.pages}</span><button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="disabled:opacity-30">Next →</button>
          </div>
        )}
      </Card>
    </>
  );
}

export default function OrdersPage() { return <Suspense><Orders /></Suspense>; }
