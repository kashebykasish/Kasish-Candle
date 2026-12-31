'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, inr } from '@/lib/api';
import { payForOrder } from '@/lib/razorpay';
import { useStore } from '@/context/Providers';
import { EmptyState, PageHero } from '@/components/ui';

const TABS = [['orders', 'Orders'], ['profile', 'Profile'], ['addresses', 'Addresses'], ['password', 'Password']];
const CANCELLABLE = ['Pending', 'Confirmed', 'Processing'];

function Orders({ toast }) {
  const [orders, setOrders] = useState(null);
  const [paying, setPaying] = useState(null);
  const load = useCallback(() => api('/orders/my-orders').then((d) => setOrders(d.orders)).catch(() => setOrders([])), []);
  useEffect(() => { load(); }, [load]);
  const cancel = async (id) => {
    if (!confirm('Cancel this order?')) return;
    try { await api(`/orders/${id}/cancel`, { method: 'POST', body: {} }); toast('Order cancelled'); load(); } catch (e) { toast(e.message, 'error'); }
  };
  const payNow = async (o) => {
    setPaying(o._id);
    try {
      const r = await payForOrder(o._id);
      toast(r.state === 'paid' ? 'Payment received. Thank you!' : r.message);
      load();
    } catch (e) { toast(e.message, 'error'); if (e.status === 410) load(); }
    setPaying(null);
  };
  if (!orders) return <div className="skeleton h-32" />;
  if (!orders.length) return <EmptyState title="No orders yet" text="Your orders will appear here." cta={['Start shopping', '/shop']} />;
  return (
    <ul className="space-y-5">{orders.map((o) => (
      <li key={o._id} className="border border-beige bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-serif text-xl">{o.orderNumber}</p><p className="text-xs text-ink/60">{new Date(o.createdAt).toLocaleDateString('en-IN')} · {o.payment.method.toUpperCase()} · {o.payment.status}</p></div>
          <span className="bg-ivory px-3 py-1 text-xs uppercase tracking-widest">{o.status}</span></div>
        <ul className="my-4 text-sm">{o.items.map((i, n) => <li key={n}>{i.name} {i.variantName && `(${i.variantName})`} × {i.quantity}</li>)}</ul>
        <div className="flex flex-wrap items-center gap-4 text-sm"><strong>{inr(o.pricing.total)}</strong>
          <Link className="underline" href={`/track-order?order=${o.orderNumber}&email=${encodeURIComponent(o.shippingAddress.email)}`}>Track</Link>
          <a className="underline" href={`/api/orders/${o._id}/invoice`}>Invoice</a>
          {o.payment.method === 'razorpay' && ['pending', 'failed'].includes(o.payment.status) && o.status === 'Pending' && (
            <button onClick={() => payNow(o)} disabled={paying === o._id} className="btn-primary !px-4 !py-2">{paying === o._id ? 'Opening…' : 'Complete payment'}</button>
          )}
          {CANCELLABLE.includes(o.status) && <button onClick={() => cancel(o._id)} className="text-red-700 underline">Cancel order</button>}</div>
      </li>))}</ul>
  );
}

function Profile({ user, toast, setUser }) {
  const [f, setF] = useState({ name: user.name, phone: user.phone || '' });
  const save = async (e) => { e.preventDefault(); try { const r = await api('/auth/profile', { method: 'PUT', body: f }); toast('Profile updated'); setUser?.(r.user); } catch (er) { toast(er.errors?.[0]?.message || er.message, 'error'); } };
  return (
    <form onSubmit={save} className="max-w-md space-y-4">
      <div><label className="label" htmlFor="pn">Name</label><input id="pn" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
      <div><label className="label" htmlFor="pe">Email</label><input id="pe" className="input bg-ivory" value={user.email} readOnly /></div>
      <div><label className="label" htmlFor="pp">Phone</label><input id="pp" className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
      <button className="btn-primary">Save changes</button>
    </form>
  );
}

function Addresses({ toast }) {
  const [list, setList] = useState(null);
  const blank = { label: 'Home', fullName: '', phone: '', line1: '', line2: '', landmark: '', city: '', state: '', pincode: '', country: 'India' };
  const [f, setF] = useState(blank);
  const [adding, setAdding] = useState(false);
  const load = useCallback(() => api('/addresses').then((d) => setList(d.addresses)), []);
  useEffect(() => { load(); }, [load]);
  const add = async (e) => { e.preventDefault(); try { await api('/addresses', { method: 'POST', body: f }); setF(blank); setAdding(false); load(); } catch (er) { toast(er.errors?.[0]?.message || er.message, 'error'); } };
  const del = async (id) => { await api(`/addresses/${id}`, { method: 'DELETE' }); load(); };
  return (
    <div>
      <div className="grid gap-4 md:grid-cols-2">{(list || []).map((a) => (
        <div key={a._id} className="border border-beige bg-white p-5 text-sm"><p className="font-medium">{a.label}{a.isDefault && ' · Default'}</p><p>{a.fullName}, {a.phone}</p><p>{a.line1}{a.line2 && `, ${a.line2}`}</p><p>{a.city}, {a.state} {a.pincode}</p>
          <button onClick={() => del(a._id)} className="mt-3 text-xs text-red-700 underline">Remove</button></div>))}</div>
      {list?.length === 0 && !adding && <p className="text-sm text-ink/60">No saved addresses.</p>}
      {!adding ? <button onClick={() => setAdding(true)} className="btn-outline mt-6">Add address</button> : (
        <form onSubmit={add} className="mt-6 grid max-w-2xl gap-3 sm:grid-cols-2">
          {[['label', 'Label'], ['fullName', 'Full name'], ['phone', 'Phone'], ['pincode', 'PIN code'], ['line1', 'Address'], ['line2', 'Apartment / house'], ['landmark', 'Landmark'], ['city', 'City'], ['state', 'State']].map(([k, l]) => (
            <div key={k}><label className="label" htmlFor={`a-${k}`}>{l}</label><input id={`a-${k}`} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>))}
          <div className="flex gap-3 sm:col-span-2"><button className="btn-primary">Save</button><button type="button" className="btn-outline" onClick={() => setAdding(false)}>Cancel</button></div>
        </form>)}
    </div>
  );
}

function Password({ toast }) {
  const [f, setF] = useState({ currentPassword: '', newPassword: '' });
  const save = async (e) => { e.preventDefault(); try { await api('/auth/password', { method: 'PUT', body: f }); toast('Password changed'); setF({ currentPassword: '', newPassword: '' }); } catch (er) { toast(er.errors?.[0]?.message || er.message, 'error'); } };
  return (
    <form onSubmit={save} className="max-w-md space-y-4">
      <div><label className="label" htmlFor="cp">Current password</label><input id="cp" type="password" autoComplete="current-password" className="input" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} /></div>
      <div><label className="label" htmlFor="np">New password</label><input id="np" type="password" autoComplete="new-password" className="input" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} /></div>
      <button className="btn-primary">Update password</button>
    </form>
  );
}

export default function Account() {
  const { user, ready, logout, toast } = useStore();
  const router = useRouter();
  const [tab, setTab] = useState('orders');
  useEffect(() => { if (ready && !user) router.replace('/login?next=/account'); }, [ready, user, router]);
  if (!user) return <div className="container-x py-24"><div className="skeleton h-40" /></div>;
  return (
    <>
      <PageHero title="My Account" subtitle={`Welcome, ${user.name.split(' ')[0]}`} />
      <div className="container-x py-12">
        {!user.emailVerified && (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border border-gold/50 bg-white p-4 text-sm">
            <span>Please verify your email address ({user.email}) so we can reach you about your orders.</span>
            <button onClick={async () => { try { toast((await api('/auth/resend-verification', { method: 'POST', body: {} })).message); } catch (e) { toast(e.message, 'error'); } }} className="text-xs uppercase tracking-luxe underline">Resend verification email</button>
          </div>
        )}
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4 border-b border-beige">
          <div role="tablist" className="flex gap-6">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px border-b-2 pb-3 text-xs uppercase tracking-luxe ${tab === k ? 'border-gold text-espresso' : 'border-transparent text-ink/50'}`}>{l}</button>)}</div>
          <div className="flex gap-4 pb-3 text-xs uppercase tracking-luxe">{user.role === 'admin' && <Link href="/admin" className="text-gold">Admin</Link>}<button onClick={async () => { await logout(); router.push('/'); }}>Log out</button></div>
        </div>
        {tab === 'orders' && <Orders toast={toast} />}
        {tab === 'profile' && <Profile user={user} toast={toast} />}
        {tab === 'addresses' && <Addresses toast={toast} />}
        {tab === 'password' && <Password toast={toast} />}
      </div>
    </>
  );
}
