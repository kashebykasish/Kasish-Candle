'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api, inr } from '@/lib/api';
import { useStore } from '@/context/Providers';
import { Badge, Card, Empty, ErrorText, Loading, PageHeader, Toggle, date, errMsg, inputCls, useLoad } from '@/components/admin/ui';

export default function Customers() {
  const { toast } = useStore();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebounced(q), 350); return () => clearTimeout(t); }, [q]);
  const { data, error, loading, reload } = useLoad(`/admin/customers?limit=100${debounced ? `&q=${encodeURIComponent(debounced)}` : ''}`);

  const setActive = async (c, isActive) => {
    if (!isActive && !confirm(`Deactivate ${c.email}? They will be signed out and unable to log in.`)) return;
    try { await api(`/admin/customers/${c._id}/status`, { method: 'PUT', body: { isActive } }); toast(isActive ? 'Account activated' : 'Account deactivated'); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  };

  return (
    <>
      <PageHeader title="Customers" subtitle={data ? `${data.total} registered customers (guest buyers appear in Orders)` : ''} />
      <Card pad={false}>
        <div className="border-b border-beige/70 p-4"><div className="relative max-w-md"><Search size={15} className="absolute left-3 top-2.5 text-ink/40" /><input aria-label="Search customers" placeholder="Name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputCls} pl-9`} /></div></div>
        {loading ? <div className="p-4"><Loading /></div> : error ? <div className="p-4"><ErrorText>{error}</ErrorText></div> : !data.customers.length ? <Empty>No customers yet.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-ivory/60 text-left text-xs uppercase tracking-wider text-ink/50"><tr><th className="px-4 py-3">Customer</th><th className="px-3 py-3">Phone</th><th className="px-3 py-3">Joined</th><th className="px-3 py-3">Orders</th><th className="px-3 py-3">Spent</th><th className="px-4 py-3">Active</th></tr></thead>
              <tbody>
                {data.customers.map((c) => (
                  <tr key={c._id} className="border-t border-beige/50">
                    <td className="px-4 py-3">{c.name}<span className="block text-xs text-ink/50"><a href={`mailto:${c.email}`} className="underline">{c.email}</a> {c.emailVerified ? <Badge tone="green">verified</Badge> : null}</span></td>
                    <td className="px-3 py-3 text-ink/70">{c.phone || '—'}</td>
                    <td className="px-3 py-3 text-ink/60">{date(c.createdAt)}</td>
                    <td className="px-3 py-3">{c.orderCount ? <Link href={`/admin/orders?q=${encodeURIComponent(c.email)}`} className="underline">{c.orderCount}</Link> : 0}</td>
                    <td className="px-3 py-3">{inr(c.totalSpent)}</td>
                    <td className="px-4 py-3"><Toggle checked={c.isActive} onChange={(v) => setActive(c, v)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
