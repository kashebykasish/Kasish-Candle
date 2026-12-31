'use client';
import Link from 'next/link';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useStore } from '@/context/Providers';
import { api, inr } from '@/lib/api';
import { useQuote } from '@/lib/useQuote';
import { payForOrder } from '@/lib/razorpay';
import { EmptyState, PageHero } from '@/components/ui';

const schema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name'),
  email: z.string().trim().email('Enter a valid email'),
  phone: z.string().trim().regex(/^(\+91[\s-]?)?[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
  line1: z.string().trim().min(3, 'Enter your address'),
  line2: z.string().optional(),
  landmark: z.string().optional(),
  city: z.string().trim().min(2, 'Enter your city'),
  state: z.string().trim().min(2, 'Enter your state'),
  pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit PIN code'),
  country: z.string().default('India'),
});

const Field = ({ label, error, children }) => (<div><label className="label">{label}</label>{children}{error && <p className="field-error" role="alert">{error.message}</p>}</div>);

function Checkout() {
  const { items, user, ready, settings, clearCart, toast } = useStore();
  const router = useRouter();
  const sp = useSearchParams();
  const coupon = sp.get('coupon') || '';
  const [method, setMethod] = useState('razorpay');
  const [addresses, setAddresses] = useState([]);
  const [busy, setBusy] = useState(false);
  const lastSubmit = useRef(null);
  const idem = useRef(typeof crypto !== 'undefined' ? crypto.randomUUID() : String(Math.random()));
  const quote = useQuote(items, coupon, method);
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { country: 'India' } });

  const payOpts = settings?.payment || {};
  useEffect(() => { if (!payOpts.razorpay && payOpts.cod) setMethod('cod'); }, [payOpts.razorpay, payOpts.cod]);
  useEffect(() => { if (user) { reset({ fullName: user.name, email: user.email, phone: user.phone || '', country: 'India' }); api('/addresses').then((d) => setAddresses(d.addresses)).catch(() => {}); } }, [user, reset]);

  const useAddress = (a) => reset({ fullName: a.fullName, email: user.email, phone: a.phone, line1: a.line1, line2: a.line2, landmark: a.landmark, city: a.city, state: a.state, pincode: a.pincode, country: a.country });

  if (!ready) return <div className="container-x py-24"><div className="skeleton h-40" /></div>;
  if (!settings?.store?.checkoutEnabled) return (<><PageHero title="Checkout" /><EmptyState title="Checkout opens soon" text="We are still preparing our first collection. Please check back shortly." cta={['Back to shop', '/shop']} /></>);
  if (!items.length) return (<><PageHero title="Checkout" /><EmptyState title="Your cart is empty" cta={['Continue shopping', '/shop']} /></>);

  const onSubmit = async (form) => {
    setBusy(true);
    const sig = JSON.stringify([form, method, coupon, items.map((i) => [i.variantId, i.quantity])]);
    const done = (processing) => {
      clearCart();
      router.push(`/order-confirmation?order=${encodeURIComponent(lastSubmit.current.order.orderNumber)}&email=${encodeURIComponent(form.email)}${processing ? '&payment=processing' : ''}`);
    };
    try {
      // Re-use the order from a previous attempt (e.g. payment window closed) unless the cart, address or method changed
      if (lastSubmit.current?.sig !== sig) {
        if (lastSubmit.current) idem.current = crypto.randomUUID();
        const { order } = await api('/orders', { method: 'POST', body: {
          items: items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })),
          shippingAddress: form, paymentMethod: method, couponCode: coupon || undefined, idempotencyKey: idem.current,
        } });
        lastSubmit.current = { sig, order };
      }
      if (method === 'cod') return done(false);
      const r = await payForOrder(lastSubmit.current.order._id);
      done(r.state !== 'paid');
    } catch (e) {
      if (e.dismissed) toast(`${e.message} Your order is saved. Press "Pay now" to try again.`, 'error');
      else toast(e.errors?.[0]?.message || e.message, 'error');
      if (!lastSubmit.current || e.status === 410) { lastSubmit.current = null; idem.current = crypto.randomUUID(); }
      setBusy(false);
    }
  };

  const p = quote?.pricing;
  return (
    <>
      <PageHero title="Checkout" />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="container-x grid gap-12 py-12 lg:grid-cols-[1fr_400px]">
        <div className="space-y-10">
          {!user && <p className="border border-beige bg-white p-4 text-sm">Have an account? <Link href="/login?next=/checkout" className="underline">Sign in</Link> or continue as a guest.</p>}
          {addresses.length > 0 && (
            <div><h2 className="mb-3 text-xl">Saved addresses</h2><div className="flex flex-wrap gap-2">{addresses.map((a) => <button type="button" key={a._id} onClick={() => useAddress(a)} className="border border-beige bg-white px-4 py-2 text-left text-xs hover:border-gold">{a.label}: {a.line1}, {a.city}</button>)}</div></div>)}
          <div>
            <h2 className="mb-5 text-2xl">Delivery details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" error={errors.fullName}><input autoComplete="name" className="input" {...register('fullName')} /></Field>
              <Field label="Email" error={errors.email}><input type="email" autoComplete="email" className="input" {...register('email')} /></Field>
              <Field label="Phone" error={errors.phone}><input type="tel" autoComplete="tel" className="input" {...register('phone')} /></Field>
              <Field label="PIN code" error={errors.pincode}><input inputMode="numeric" autoComplete="postal-code" className="input" {...register('pincode')} /></Field>
              <div className="sm:col-span-2"><Field label="Address" error={errors.line1}><input autoComplete="address-line1" className="input" {...register('line1')} /></Field></div>
              <Field label="Apartment / house (optional)"><input autoComplete="address-line2" className="input" {...register('line2')} /></Field>
              <Field label="Landmark (optional)"><input className="input" {...register('landmark')} /></Field>
              <Field label="City" error={errors.city}><input autoComplete="address-level2" className="input" {...register('city')} /></Field>
              <Field label="State" error={errors.state}><input autoComplete="address-level1" className="input" {...register('state')} /></Field>
              <Field label="Country"><input readOnly className="input bg-ivory" {...register('country')} /></Field>
            </div>
          </div>
          <fieldset><legend className="mb-4 text-2xl">Payment</legend>
            <div className="space-y-3">
              {payOpts.razorpay && <label className={`flex cursor-pointer items-start gap-3 border bg-white p-4 ${method === 'razorpay' ? 'border-espresso' : 'border-beige'}`}><input type="radio" name="pm" checked={method === 'razorpay'} onChange={() => setMethod('razorpay')} className="mt-1 accent-espresso" /><span><span className="block text-sm font-medium">Pay online</span><span className="text-xs text-ink/60">UPI, cards, net banking and wallets via Razorpay</span></span></label>}
              {payOpts.cod && <label className={`flex cursor-pointer items-start gap-3 border bg-white p-4 ${method === 'cod' ? 'border-espresso' : 'border-beige'}`}><input type="radio" name="pm" checked={method === 'cod'} onChange={() => setMethod('cod')} className="mt-1 accent-espresso" /><span><span className="block text-sm font-medium">Cash on Delivery</span>{settings.shipping.codFee > 0 && <span className="text-xs text-ink/60">Extra fee {inr(settings.shipping.codFee)}</span>}</span></label>}
              {!payOpts.razorpay && !payOpts.cod && <p className="text-sm text-red-700">No payment method is available right now. Please contact us.</p>}
            </div>
          </fieldset>
        </div>

        <aside className="h-fit border border-beige bg-white p-6">
          <h2 className="mb-5 text-2xl">Order summary</h2>
          <ul className="mb-5 space-y-3 text-sm">{items.map((i) => <li key={i.key || i._id} className="flex justify-between gap-3"><span>{i.name} <span className="text-ink/50">× {i.quantity}</span></span><span>{inr(i.price * i.quantity)}</span></li>)}</ul>
          <dl className="space-y-2 border-t border-beige pt-4 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{inr(p?.subtotal ?? 0)}</dd></div>
            {p?.discount > 0 && <div className="flex justify-between text-gold"><dt>Discount</dt><dd>−{inr(p.discount)}</dd></div>}
            <div className="flex justify-between"><dt>Shipping</dt><dd>{p ? (p.shipping ? inr(p.shipping) : 'Free') : '—'}</dd></div>
            {p?.codFee > 0 && <div className="flex justify-between"><dt>COD fee</dt><dd>{inr(p.codFee)}</dd></div>}
            <div className="flex justify-between border-t border-beige pt-3 text-base font-medium"><dt>Total</dt><dd>{inr(p?.total ?? 0)}</dd></div>
          </dl>
          <button disabled={busy || !p} className="btn-primary mt-6 w-full">{busy ? 'Processing…' : method === 'cod' ? 'Place order' : 'Pay now'}</button>
          <p className="mt-3 text-center text-[11px] text-ink/50">Payments are verified securely on our server.</p>
        </aside>
      </form>
    </>
  );
}

export default function CheckoutPage() { return <Suspense><Checkout /></Suspense>; }
