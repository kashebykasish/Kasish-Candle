'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useStore } from '@/context/Providers';
import { PageHero } from '@/components/ui';
import { BRAND_EMAIL } from '@/lib/brand';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your name'),
  email: z.string().trim().email('Enter a valid email'),
  phone: z.string().optional(),
  subject: z.string().optional(),
  message: z.string().trim().min(10, 'Please write at least 10 characters'),
});

export default function Contact() {
  const { settings } = useStore();
  const c = { ...settings?.contact, email: settings?.contact?.email || BRAND_EMAIL };
  const [done, setDone] = useState('');
  const [err, setErr] = useState('');
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) });
  const submit = async (v) => {
    setErr('');
    try { const r = await api('/contact', { method: 'POST', body: v }); setDone(r.message); reset(); }
    catch (e) { setErr(e.errors?.[0]?.message || e.message); }
  };
  const wa = String(c.whatsapp || '').replace(/\D/g, '');
  return (
    <>
      <PageHero title="Contact Us" subtitle="Questions about a fragrance, an order or gifting? We would love to hear from you." />
      <div className="container-x grid gap-14 py-16 md:grid-cols-[1fr_320px]">
        <form onSubmit={handleSubmit(submit)} noValidate className="space-y-5">
          {[['name', 'Name'], ['email', 'Email'], ['phone', 'Phone (optional)'], ['subject', 'Subject (optional)']].map(([n, l]) => (
            <div key={n}><label htmlFor={n} className="label">{l}</label><input id={n} className="input" {...register(n)} />{errors[n] && <p className="field-error" role="alert">{errors[n].message}</p>}</div>))}
          <div><label htmlFor="message" className="label">Message</label><textarea id="message" rows={6} className="input" {...register('message')} />{errors.message && <p className="field-error" role="alert">{errors.message.message}</p>}</div>
          {err && <p className="field-error">{err}</p>}{done && <p className="text-sm text-gold" role="status">{done}</p>}
          <button disabled={isSubmitting} className="btn-primary">{isSubmitting ? 'Sending…' : 'Send message'}</button>
        </form>
        <aside className="space-y-4 text-sm">
          <h2 className="text-2xl">Get in touch</h2>
          {c.email && <p><a href={`mailto:${c.email}`} className="underline">{c.email}</a></p>}
          {c.phone && <p>{c.phone}</p>}
          {c.address && <p className="whitespace-pre-line">{c.address}</p>}
          {wa && <a className="btn-outline" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${wa}?text=${encodeURIComponent('Hello KASHÉ, I have an enquiry about an order.')}`}>WhatsApp us</a>}
          {!c.email && !c.phone && !wa && <p className="text-ink/60">Please use the form and we will reply by email.</p>}
        </aside>
      </div>
    </>
  );
}
