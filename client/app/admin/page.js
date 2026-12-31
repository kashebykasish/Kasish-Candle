'use client';
import Link from 'next/link';
import IntegrationsPanel from '@/components/admin/IntegrationsPanel';
import { inr } from '@/lib/api';
import { Badge, Card, Empty, ErrorText, Loading, PageHeader, PAY_TONE, STATUS_TONE, date, useLoad } from '@/components/admin/ui';

export default function Dashboard() {
  const { data, error, loading } = useLoad('/admin/dashboard');
  const { data: s } = useLoad('/admin/settings');
  const { data: prod } = useLoad('/products?admin=1&limit=100');
  const unpriced = (prod?.products || []).filter((p) => !p.variants.some((v) => v.isActive && v.price > 0)).length;

  if (loading) return <Loading />;
  if (error) return <ErrorText>{error}</ErrorText>;
  const st = data.stats;
  const max = Math.max(1, ...data.salesChart.map((d) => d.revenue));

  const stats = [
    ['Revenue', inr(st.revenue), 'Paid orders, net of refunds'], ['Orders', st.orders], ['Customers', st.customers], ['Products', st.products],
    ['Pending', st.pending, 'Pending, confirmed or processing'], ['Delivered', st.delivered], ['Cancelled', st.cancelled], ['Low stock', data.lowStock.length],
  ];

  return (
    <>
      <PageHeader title="Dashboard" subtitle="An overview of your store" />

      {(s?.settings?.store?.comingSoon || !s?.settings?.store?.checkoutEnabled || unpriced > 0) && (
        <div className="mb-6 rounded border border-gold/50 bg-gold/10 p-4 text-sm">
          <p className="mb-1 font-medium text-espresso">Before you start selling</p>
          <ul className="list-inside list-disc space-y-0.5 text-ink/80">
            {unpriced > 0 && <li>{unpriced} product{unpriced > 1 ? 's have' : ' has'} no price yet and show “Price coming soon”. <Link href="/admin/products" className="underline">Set prices</Link></li>}
            {s?.settings?.store?.comingSoon && <li>Coming soon mode is on.</li>}
            {!s?.settings?.store?.checkoutEnabled && <li>Checkout is closed. <Link href="/admin/settings" className="underline">Open it in Settings</Link> when you are ready.</li>}
          </ul>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(([l, v, hint]) => (
          <div key={l} className="rounded border border-beige bg-white p-5" title={hint}>
            <p className="text-xs uppercase tracking-widest text-ink/50">{l}</p>
            <p className="mt-2 font-serif text-3xl text-espresso">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Sales – last 30 days" className="xl:col-span-2">
          {data.salesChart.length ? (
            <div className="flex h-48 items-end gap-1" role="img" aria-label="Daily revenue chart">
              {data.salesChart.map((d) => (
                <div key={d._id} className="group relative flex-1">
                  <div className="rounded-t bg-gold/70 transition group-hover:bg-espresso" style={{ height: `${Math.max(4, (d.revenue / max) * 180)}px` }} />
                  <span className="pointer-events-none absolute -top-8 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-espresso px-2 py-1 text-[10px] text-ivory group-hover:block">{d._id}: {inr(d.revenue)}</span>
                </div>
              ))}
            </div>
          ) : <Empty>No paid orders in the last 30 days.</Empty>}
        </Card>

        <IntegrationsPanel flags={s?.integrations} />

        <Card title="Recent orders" className="xl:col-span-2" pad={false} actions={<Link href="/admin/orders" className="text-xs underline">View all</Link>}>
          {data.recentOrders.length ? (
            <table className="w-full text-sm">
              <tbody>
                {data.recentOrders.map((o) => (
                  <tr key={o._id} className="border-b border-beige/50 last:border-0">
                    <td className="px-5 py-3"><Link href={`/admin/orders/${o._id}`} className="font-medium underline">{o.orderNumber}</Link><span className="block text-xs text-ink/50">{o.shippingAddress?.fullName}</span></td>
                    <td className="px-3 py-3 text-ink/60">{date(o.createdAt)}</td>
                    <td className="px-3 py-3"><Badge tone={STATUS_TONE[o.status]}>{o.status}</Badge></td>
                    <td className="px-3 py-3"><Badge tone={PAY_TONE[o.payment?.status]}>{o.payment?.status}</Badge></td>
                    <td className="px-5 py-3 text-right">{inr(o.pricing?.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Empty>No orders yet.</Empty>}
        </Card>

        <div className="space-y-6">
          <Card title="Low stock" actions={<Link href="/admin/inventory" className="text-xs underline">Inventory</Link>}>
            {data.lowStock.length ? (
              <ul className="space-y-2 text-sm">{data.lowStock.map((l) => <li key={l.variantId} className="flex justify-between gap-2"><span>{l.name} <span className="text-ink/50">· {l.variant}</span></span><Badge tone={l.stock === 0 ? 'red' : 'gold'}>{l.stock} left</Badge></li>)}</ul>
            ) : <p className="text-sm text-ink/50">All products are well stocked.</p>}
          </Card>
          <Card title="Top sellers">
            {data.topProducts.length ? (
              <ul className="space-y-2 text-sm">{data.topProducts.map((t) => <li key={t._id} className="flex justify-between"><span>{t.name}</span><span className="text-ink/60">{t.units} sold</span></li>)}</ul>
            ) : <p className="text-sm text-ink/50">No sales yet.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
