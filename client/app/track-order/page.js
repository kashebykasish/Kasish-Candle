'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, inr } from '@/lib/api';
import { PageHero } from '@/components/ui';

function Tracker() {
  const sp = useSearchParams();
  const [form, setForm] = useState({ orderNumber: sp.get('order') || '', email: sp.get('email') || '' });
  const [order, setOrder] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setOrder(null); setBusy(true);
    try { setOrder((await api('/orders/track', { method: 'POST', body: form })).order); } catch (er) { setErr(er.errors?.[0]?.message || er.message); }
    setBusy(false);
  };
  return (
    <div className="container-x max-w-2xl py-14">
      <form onSubmit={submit} className="space-y-4 border border-beige bg-white p-8">
        <div><label htmlFor="on" className="label">Order number</label><input id="on" required className="input" value={form.orderNumber} onChange={(e) => setForm({ ...form, orderNumber: e.target.value })} /></div>
        <div><label htmlFor="em" className="label">Email used at checkout</label><input id="em" type="email" required className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        {err && <p className="field-error" role="alert">{err}</p>}
        <button disabled={busy} className="btn-primary w-full">{busy ? 'Looking up…' : 'Track order'}</button>
      </form>
      {order && (
        <div className="mt-8 border border-beige bg-white p-8">
          <p className="eyebrow">Order {order.orderNumber}</p>
          <h2 className="mt-1 text-3xl">{order.status}</h2>
          {order.shipment?.trackingNumber && <p className="mt-3 text-sm">{order.shipment.courier} · {order.shipment.trackingNumber} {order.shipment.trackingUrl && <a href={order.shipment.trackingUrl} className="underline" target="_blank" rel="noopener noreferrer">Track shipment</a>}</p>}
          <ol className="mt-6 space-y-2 border-l border-gold pl-5 text-sm">{order.statusHistory.map((s, i) => <li key={i}>{s.status} <span className="text-ink/50">· {new Date(s.at).toLocaleString('en-IN')}</span></li>)}</ol>
          <ul className="mt-6 divide-y divide-beige/60 text-sm">{order.items.map((i, n) => <li key={n} className="flex justify-between py-2"><span>{i.name} × {i.quantity}</span><span>{inr(i.price * i.quantity)}</span></li>)}</ul>
          <p className="mt-4 text-right font-medium">Total {inr(order.pricing.total)}</p>
        </div>
      )}
    </div>
  );
}
export default function Page() { return (<><PageHero title="Track Your Order" /><Suspense><Tracker /></Suspense></>); }
