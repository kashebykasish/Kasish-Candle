'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="font-serif text-3xl text-espresso">{title}</h1>{subtitle && <p className="mt-1 text-sm text-ink/60">{subtitle}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className = '', pad = true }) {
  return (
    <section className={`rounded border border-beige bg-white ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-3 border-b border-beige/70 px-5 py-3.5">
          <h2 className="font-sans text-xs font-medium uppercase tracking-widest text-espresso">{title}</h2>{actions}
        </div>
      )}
      <div className={pad ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

const TONES = {
  gray: 'bg-gray-100 text-gray-700', green: 'bg-green-100 text-green-800', gold: 'bg-gold/20 text-espresso',
  red: 'bg-red-100 text-red-800', blue: 'bg-blue-100 text-blue-800',
};
export function Badge({ children, tone = 'gray' }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium ${TONES[tone]}`}>{children}</span>;
}

export const STATUS_TONE = {
  Pending: 'gold', Confirmed: 'blue', Processing: 'blue', Packed: 'blue', Shipped: 'blue', 'Out for Delivery': 'blue',
  Delivered: 'green', Cancelled: 'red', Returned: 'gray', Refunded: 'gray',
};
export const PAY_TONE = { paid: 'green', pending: 'gold', cod_pending: 'gold', failed: 'red', refunded: 'gray', partially_refunded: 'gray' };
export const STATUSES = ['Pending', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled', 'Returned', 'Refunded'];

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-espresso/80">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-ink/50">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <button type="button" role="switch" aria-checked={!!checked} onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition ${checked ? 'bg-espresso' : 'bg-beige'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </button>
      <span><span className="block text-sm">{label}</span>{hint && <span className="block text-[11px] text-ink/50">{hint}</span>}</span>
    </label>
  );
}

export const inputCls = 'w-full rounded border border-beige bg-white px-3 py-2 text-sm outline-none focus:border-gold';
export const btn = 'inline-flex items-center justify-center gap-2 rounded px-4 py-2 text-sm transition disabled:opacity-50';
export const btnPrimary = `${btn} bg-espresso text-ivory hover:bg-ink`;
export const btnGhost = `${btn} border border-beige bg-white hover:border-gold`;
export const btnDanger = `${btn} border border-red-200 bg-white text-red-700 hover:bg-red-50`;

export function Loading() { return <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded bg-beige/40" />)}</div>; }
export function Empty({ children }) { return <p className="py-10 text-center text-sm text-ink/50">{children}</p>; }
export function ErrorText({ children }) { return children ? <p className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{children}</p> : null; }

/** Loads an admin API path; reload() refetches. */
export function useLoad(path) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const load = useCallback(async () => {
    if (!path) return;
    setState((s) => ({ ...s, loading: true, error: '' }));
    try { setState({ data: await api(path), error: '', loading: false }); }
    catch (e) { setState({ data: null, error: e.message, loading: false }); }
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

export async function uploadImages(files, folder = 'products') {
  const fd = new FormData();
  [...files].forEach((f) => fd.append('images', f));
  const res = await fetch(`/api/admin/uploads?folder=${folder}`, { method: 'POST', body: fd, credentials: 'include' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Upload failed');
  return data.images;
}

export const errMsg = (e) => e?.errors?.[0] ? `${e.errors[0].field}: ${e.errors[0].message}` : e?.message || 'Something went wrong';
export const date = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const dateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
