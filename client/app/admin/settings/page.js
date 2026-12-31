'use client';
import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useStore } from '@/context/Providers';
import { Card, ErrorText, Field, Loading, PageHeader, Toggle, btnPrimary, errMsg, inputCls, useLoad } from '@/components/admin/ui';

const TABS = [['store', 'Store status'], ['contact', 'Brand & contact'], ['shipping', 'Shipping & payments'], ['home', 'Home page'], ['content', 'Pages & policies'], ['faq', 'FAQ'], ['invoice', 'Invoice & tax']];

export default function Settings() {
  const { toast } = useStore();
  const { data, error, loading } = useLoad('/admin/settings');
  const [s, setS] = useState(null);
  const [tab, setTab] = useState('store');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setS(data.settings); }, [data]);

  if (loading || (!s && !error)) return <Loading />;
  if (error) return <ErrorText>{error}</ErrorText>;
  const integ = data.integrations;

  // set('shipping.flatRate', 5)
  const set = (path, value) => setS((prev) => {
    const next = structuredClone(prev);
    const keys = path.split('.');
    let o = next;
    keys.slice(0, -1).forEach((k) => { o[k] = o[k] ?? {}; o = o[k]; });
    o[keys.at(-1)] = value;
    return next;
  });
  const txt = (path, props = {}) => {
    const v = path.split('.').reduce((o, k) => o?.[k], s) ?? '';
    return <input className={inputCls} value={v} onChange={(e) => set(path, props.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} {...props} />;
  };
  const area = (path, rows = 8) => <textarea rows={rows} className={inputCls} value={path.split('.').reduce((o, k) => o?.[k], s) ?? ''} onChange={(e) => set(path, e.target.value)} />;

  const save = async () => {
    setBusy(true);
    try {
      const { brand, contact, social, shipping, tax, payment, invoice, store, announcements, banners, instagramPosts, content } = s;
      const r = await api('/admin/settings', { method: 'PUT', body: { brand, contact, social, shipping, tax, payment, invoice, store, announcements: announcements.filter(Boolean), banners, instagramPosts: instagramPosts.filter((p) => p.image), content } });
      setS(r.settings);
      toast('Settings saved. Store pages refresh within a minute.');
    } catch (e) { toast(errMsg(e), 'error'); }
    setBusy(false);
  };

  return (
    <>
      <PageHeader title="Settings" actions={<button onClick={save} disabled={busy} className={btnPrimary}>{busy ? 'Saving…' : 'Save settings'}</button>} />
      <div className="mb-6 flex flex-wrap gap-x-6 gap-y-2 border-b border-beige text-sm" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px border-b-2 pb-2 ${tab === k ? 'border-gold text-espresso' : 'border-transparent text-ink/50'}`}>{l}</button>)}
      </div>

      {tab === 'store' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Store status">
            <div className="space-y-5">
              <Toggle checked={s.store.comingSoon} onChange={(v) => set('store.comingSoon', v)} label="Coming soon mode" hint="Shows a coming-soon message and email sign-up on the home page" />
              <Toggle checked={s.store.checkoutEnabled} onChange={(v) => set('store.checkoutEnabled', v)} label="Checkout open" hint="When off, customers can browse but not place orders. Turning this on also turns off Coming soon mode." />
              <Field label="Coming soon message">{area('store.comingSoonMessage', 3)}</Field>
            </div>
          </Card>
          <Card title="Announcement bar" actions={<button type="button" onClick={() => set('announcements', [...s.announcements, ''])} className="flex items-center gap-1 text-xs underline"><Plus size={14} /> Add</button>}>
            <p className="mb-3 text-[11px] text-ink/50">Messages rotate every 5 seconds at the top of every page.</p>
            {s.announcements.map((a, i) => (
              <div key={i} className="mb-2 flex gap-2">
                <input aria-label={`Announcement ${i + 1}`} className={inputCls} value={a} onChange={(e) => set('announcements', s.announcements.map((x, n) => (n === i ? e.target.value : x)))} />
                <button type="button" aria-label="Remove" onClick={() => set('announcements', s.announcements.filter((_, n) => n !== i))} className="p-2 text-red-700"><Trash2 size={15} /></button>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'contact' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Contact details">
            <div className="grid gap-4">
              <Field label="Email">{txt('contact.email', { type: 'email' })}</Field>
              <Field label="Phone">{txt('contact.phone')}</Field>
              <Field label="WhatsApp number" hint="Digits with country code, e.g. 919876543210. Shows the WhatsApp button on every page.">{txt('contact.whatsapp')}</Field>
              <Field label="Business address">{area('contact.address', 3)}</Field>
            </div>
          </Card>
          <Card title="Brand & social">
            <div className="grid gap-4">
              <Field label="Brand description" hint="Shown in the footer">{area('brand.description', 3)}</Field>
              <Field label="Instagram URL">{txt('social.instagram')}</Field>
              <Field label="Instagram handle">{txt('social.instagramHandle')}</Field>
              <Field label="Facebook URL">{txt('social.facebook')}</Field>
              <Field label="Pinterest URL">{txt('social.pinterest')}</Field>
              <Field label="YouTube URL">{txt('social.youtube')}</Field>
            </div>
          </Card>
        </div>
      )}

      {tab === 'shipping' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Shipping">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Flat shipping charge ₹">{txt('shipping.flatRate', { type: 'number', min: 0 })}</Field>
              <Field label="Free shipping above ₹" hint="0 = no free shipping">{txt('shipping.freeShippingThreshold', { type: 'number', min: 0 })}</Field>
              <Field label="Estimated delivery" hint="Only fill if you can promise it, e.g. 3–7 business days" className="sm:col-span-2">{txt('shipping.estimatedDelivery')}</Field>
            </div>
          </Card>
          <Card title="Payments">
            <div className="space-y-5">
              <Toggle checked={s.payment.razorpayEnabled} onChange={(v) => set('payment.razorpayEnabled', v)} label="Online payment (Razorpay)" hint={integ.razorpay ? 'Razorpay keys are configured' : 'Razorpay keys are not set in server/.env, so online payment stays hidden until they are added'} />
              <Toggle checked={s.shipping.codEnabled} onChange={(v) => set('shipping.codEnabled', v)} label="Cash on Delivery" />
              {s.shipping.codEnabled && <Field label="COD fee ₹" hint="0 = no extra fee">{txt('shipping.codFee', { type: 'number', min: 0 })}</Field>}
            </div>
          </Card>
        </div>
      )}

      {tab === 'home' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Hero banner" actions={<button type="button" onClick={() => set('banners', [...s.banners, { title: '', subtitle: '', image: '', link: '/shop', isActive: true }])} className="flex items-center gap-1 text-xs underline"><Plus size={14} /> Add</button>}>
            <p className="mb-3 text-[11px] text-ink/50">The first active banner is used. Leave the title empty to keep “Scent the moment.”</p>
            {s.banners.map((b, i) => (
              <div key={b._id || i} className="mb-4 grid gap-3 rounded border border-beige p-3">
                {b.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={b.image} alt="" className="h-28 w-full rounded object-cover" />}
                <Field label="Image URL">{txt(`banners.${i}.image`)}</Field>
                <div className="grid gap-3 sm:grid-cols-2"><Field label="Title">{txt(`banners.${i}.title`)}</Field><Field label="Subtitle">{txt(`banners.${i}.subtitle`)}</Field></div>
                <div className="flex items-center justify-between"><Toggle checked={b.isActive} onChange={(v) => set(`banners.${i}.isActive`, v)} label="Active" /><button type="button" onClick={() => set('banners', s.banners.filter((_, n) => n !== i))} className="text-xs text-red-700 underline">Remove</button></div>
              </div>
            ))}
          </Card>
          <Card title="Instagram photos" actions={<button type="button" onClick={() => set('instagramPosts', [...s.instagramPosts, { image: '', link: '' }])} className="flex items-center gap-1 text-xs underline"><Plus size={14} /> Add</button>}>
            <p className="mb-3 text-[11px] text-ink/50">Up to 4 are shown in the “Follow the art of scent” section. Paste image links and the matching post links.</p>
            {s.instagramPosts.map((p, i) => (
              <div key={p._id || i} className="mb-2 flex gap-2">
                <input aria-label="Image URL" placeholder="Image URL" className={inputCls} value={p.image || ''} onChange={(e) => set(`instagramPosts.${i}.image`, e.target.value)} />
                <input aria-label="Post link" placeholder="Post link" className={inputCls} value={p.link || ''} onChange={(e) => set(`instagramPosts.${i}.link`, e.target.value)} />
                <button type="button" aria-label="Remove" onClick={() => set('instagramPosts', s.instagramPosts.filter((_, n) => n !== i))} className="p-2 text-red-700"><Trash2 size={15} /></button>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'content' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <p className="text-sm text-ink/60 lg:col-span-2">Leave a blank line between paragraphs. Pages without text show “This page will be published shortly”. Have your policies reviewed before publishing them.</p>
          {[['content.about', 'About KASHÉ'], ['content.story', 'Our Story'], ['content.policies.shipping', 'Shipping Policy'], ['content.policies.returns', 'Return & Refund Policy'], ['content.policies.privacy', 'Privacy Policy'], ['content.policies.terms', 'Terms & Conditions'], ['content.policies.candleCare', 'Candle Care Guide']].map(([p, l]) => (
            <Card key={p} title={l}>{area(p, 10)}</Card>
          ))}
        </div>
      )}

      {tab === 'faq' && (
        <Card title="Frequently asked questions" actions={<button type="button" onClick={() => set('content.faq', [...(s.content.faq || []), { question: '', answer: '' }])} className="flex items-center gap-1 text-xs underline"><Plus size={14} /> Add question</button>}>
          {!(s.content.faq || []).length && <p className="text-sm text-ink/50">No questions yet.</p>}
          {(s.content.faq || []).map((q, i) => (
            <div key={q._id || i} className="mb-4 grid gap-2 rounded border border-beige p-3">
              <Field label={`Question ${i + 1}`}>{txt(`content.faq.${i}.question`)}</Field>
              <Field label="Answer">{area(`content.faq.${i}.answer`, 3)}</Field>
              <button type="button" onClick={() => set('content.faq', s.content.faq.filter((_, n) => n !== i))} className="justify-self-end text-xs text-red-700 underline">Remove</button>
            </div>
          ))}
        </Card>
      )}

      {tab === 'invoice' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Invoice details">
            <div className="grid gap-4">
              <Field label="Business name">{txt('invoice.businessName')}</Field>
              <Field label="Business address">{area('invoice.address', 3)}</Field>
              <Field label="GSTIN">{txt('invoice.gstin')}</Field>
              <Field label="Footer note">{txt('invoice.footerNote')}</Field>
            </div>
          </Card>
          <Card title="Tax (GST)">
            <div className="space-y-5">
              <Toggle checked={s.tax.enabled} onChange={(v) => set('tax.enabled', v)} label="Show GST" hint="Confirm your GST requirements with your accountant" />
              {s.tax.enabled && <>
                <Field label="GST rate %">{txt('tax.rate', { type: 'number', min: 0, max: 28 })}</Field>
                <Toggle checked={s.tax.inclusive} onChange={(v) => set('tax.inclusive', v)} label="Prices include GST" hint="When off, GST is added on top at checkout" />
              </>}
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
