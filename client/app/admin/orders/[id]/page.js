'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, inr } from '@/lib/api';
import { useStore } from '@/context/Providers';
import { Badge, Card, ErrorText, Field, Loading, PageHeader, PAY_TONE, STATUS_TONE, STATUSES, btnDanger, btnGhost, btnPrimary, dateTime, errMsg, inputCls, useLoad } from '@/components/admin/ui';

export default function OrderDetail({ params }) {
  const { toast } = useStore();
  const { data, error, loading, reload } = useLoad(`/admin/orders/${params.id}`);
  const [f, setF] = useState({ status: '', note: '', courier: '', trackingNumber: '', trackingUrl: '' });
  const [refund, setRefund] = useState('');
  const [busy, setBusy] = useState(false);
  const o = data?.order;
  useEffect(() => { if (o) setF({ status: o.status, note: '', courier: o.shipment?.courier || '', trackingNumber: o.shipment?.trackingNumber || '', trackingUrl: o.shipment?.trackingUrl || '' }); }, [o]);

  if (loading) return <Loading />;
  if (error) return <ErrorText>{error}</ErrorText>;
  const a = o.shippingAddress;
  const locked = ['Cancelled', 'Refunded'].includes(o.status);
  const refundable = o.pricing.total - (o.payment.refundedAmount || 0);

  const update = async (e) => {
    e.preventDefault();
    if (f.status === 'Cancelled' && !confirm('Cancel this order? Stock will be restored and paid online orders refunded automatically.')) return;
    setBusy(true);
    try { await api(`/admin/orders/${o._id}/status`, { method: 'PUT', body: { ...f, note: f.note || undefined } }); toast('Order updated'); reload(); } catch (er) { toast(errMsg(er), 'error'); }
    setBusy(false);
  };
  const doRefund = async () => {
    const amount = refund ? Number(refund) : refundable;
    if (!confirm(`Refund ${inr(amount)}?${o.payment.method === 'cod' ? ' (COD refunds are recorded here; pay the customer manually.)' : ' This sends the refund through Razorpay.'}`)) return;
    setBusy(true);
    try { await api(`/admin/orders/${o._id}/refund`, { method: 'POST', body: refund ? { amount } : {} }); toast('Refund recorded'); setRefund(''); reload(); } catch (er) { toast(errMsg(er), 'error'); }
    setBusy(false);
  };
  const shiprocket = async () => {
    try { await api(`/admin/orders/${o._id}/shipment`, { method: 'POST', body: {} }); toast('Shipment created in Shiprocket'); reload(); } catch (er) { toast(errMsg(er), 'error'); }
  };

  return (
    <>
      <Link href="/admin/orders" className="text-xs underline">← Orders</Link>
      <PageHeader title={`Order ${o.orderNumber}`} subtitle={`Placed ${dateTime(o.createdAt)}`}
        actions={<><Badge tone={STATUS_TONE[o.status]}>{o.status}</Badge><a href={`/api/orders/${o._id}/invoice`} className={btnGhost}>Download invoice</a></>} />
      {o.notes?.includes('[ACTION REQUIRED]') && <div className="mb-6"><ErrorText>{o.notes}</ErrorText></div>}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Items" pad={false}>
            <table className="w-full text-sm">
              <tbody>
                {o.items.map((i, n) => (
                  <tr key={n} className="border-b border-beige/50">
                    <td className="px-5 py-3"><div className="flex items-center gap-3"><span className="h-12 w-12 overflow-hidden rounded bg-beige/40">{i.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.image} alt="" className="h-full w-full object-cover" />}</span><span>{i.name}<span className="block text-xs text-ink/50">{i.variantName}{i.sku && ` · ${i.sku}`}</span></span></div></td>
                    <td className="px-3 py-3 text-ink/60">{inr(i.price)} × {i.quantity}</td>
                    <td className="px-5 py-3 text-right">{inr(i.price * i.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="space-y-1 p-5 text-sm">
              <div className="flex justify-between"><dt className="text-ink/60">Subtotal</dt><dd>{inr(o.pricing.subtotal)}</dd></div>
              {o.pricing.discount > 0 && <div className="flex justify-between"><dt className="text-ink/60">Discount {o.couponCode && `(${o.couponCode})`}</dt><dd>−{inr(o.pricing.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-ink/60">Shipping</dt><dd>{o.pricing.shipping ? inr(o.pricing.shipping) : 'Free'}</dd></div>
              {o.pricing.codFee > 0 && <div className="flex justify-between"><dt className="text-ink/60">COD fee</dt><dd>{inr(o.pricing.codFee)}</dd></div>}
              {o.pricing.tax > 0 && <div className="flex justify-between"><dt className="text-ink/60">GST (included)</dt><dd>{inr(o.pricing.tax)}</dd></div>}
              <div className="flex justify-between border-t border-beige pt-2 font-medium"><dt>Total</dt><dd>{inr(o.pricing.total)}</dd></div>
            </dl>
          </Card>

          <Card title="Update status & tracking">
            {locked ? <p className="text-sm text-ink/60">This order is {o.status.toLowerCase()} and can no longer be changed.</p> : (
              <form onSubmit={update} className="grid gap-4 sm:grid-cols-2">
                <Field label="Status"><select className={inputCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></Field>
                <Field label="Note (optional)" hint="Saved in the order history"><input className={inputCls} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
                <Field label="Courier"><input className={inputCls} placeholder="e.g. Delhivery" value={f.courier} onChange={(e) => setF({ ...f, courier: e.target.value })} /></Field>
                <Field label="Tracking number"><input className={inputCls} value={f.trackingNumber} onChange={(e) => setF({ ...f, trackingNumber: e.target.value })} /></Field>
                <Field label="Tracking link" className="sm:col-span-2"><input className={inputCls} placeholder="https://…" value={f.trackingUrl} onChange={(e) => setF({ ...f, trackingUrl: e.target.value })} /></Field>
                <div className="flex flex-wrap justify-between gap-2 sm:col-span-2">
                  <button type="button" onClick={shiprocket} className={btnGhost}>Create Shiprocket shipment</button>
                  <button disabled={busy} className={btnPrimary}>{busy ? 'Saving…' : 'Save update'}</button>
                </div>
                <p className="text-[11px] text-ink/50 sm:col-span-2">Setting “Shipped” or “Delivered” emails the customer. “Cancelled” restores stock and refunds paid online orders.</p>
              </form>
            )}
          </Card>

          <Card title="History">
            <ol className="space-y-2 border-l border-gold pl-5 text-sm">
              {[...o.statusHistory].reverse().map((h, i) => <li key={i}><Badge tone={STATUS_TONE[h.status]}>{h.status}</Badge> <span className="text-ink/50">{dateTime(h.at)}</span>{h.note && <span className="block text-ink/70">{h.note}</span>}</li>)}
            </ol>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Customer">
            <p className="text-sm font-medium">{a.fullName}</p>
            <p className="text-sm"><a href={`mailto:${a.email}`} className="underline">{a.email}</a></p>
            <p className="text-sm"><a href={`tel:${a.phone}`}>{a.phone}</a></p>
            <p className="mt-1 text-xs text-ink/50">{o.user ? `Account: ${o.user.email}` : 'Guest checkout'}</p>
            <p className="mt-4 text-xs font-medium uppercase tracking-widest text-ink/50">Shipping address</p>
            <p className="text-sm">{a.line1}{a.line2 && `, ${a.line2}`}{a.landmark && <><br />Near {a.landmark}</>}<br />{a.city}, {a.state} {a.pincode}<br />{a.country}</p>
            {o.notes && !o.notes.includes('[ACTION') && <p className="mt-4 rounded bg-ivory p-3 text-sm">Note: {o.notes}</p>}
          </Card>
          <Card title="Payment">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-ink/60">Method</dt><dd className="uppercase">{o.payment.method}</dd></div>
              <div className="flex justify-between"><dt className="text-ink/60">Status</dt><dd><Badge tone={PAY_TONE[o.payment.status]}>{o.payment.status}</Badge></dd></div>
              {o.payment.paidAt && <div className="flex justify-between"><dt className="text-ink/60">Paid</dt><dd>{dateTime(o.payment.paidAt)}</dd></div>}
              {o.payment.razorpayOrderId && <div className="flex justify-between gap-2"><dt className="text-ink/60">Razorpay order</dt><dd className="truncate text-xs">{o.payment.razorpayOrderId}</dd></div>}
              {o.payment.razorpayPaymentId && <div className="flex justify-between gap-2"><dt className="text-ink/60">Payment ID</dt><dd className="truncate text-xs">{o.payment.razorpayPaymentId}</dd></div>}
              {o.payment.refundedAmount > 0 && <div className="flex justify-between"><dt className="text-ink/60">Refunded</dt><dd>{inr(o.payment.refundedAmount)}</dd></div>}
              {o.payment.failureReason && <p className="text-xs text-red-700">{o.payment.failureReason}</p>}
            </dl>
            {['paid', 'partially_refunded'].includes(o.payment.status) && refundable > 0 && (
              <div className="mt-4 border-t border-beige pt-4">
                <Field label="Refund amount" hint={`Leave empty to refund the full ${inr(refundable)}`}><input type="number" min="1" max={refundable} className={inputCls} value={refund} onChange={(e) => setRefund(e.target.value)} /></Field>
                <button disabled={busy} onClick={doRefund} className={`${btnDanger} mt-2 w-full`}>Issue refund</button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
