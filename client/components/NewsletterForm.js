'use client';
import { useState } from 'react';
import { api } from '@/lib/api';

export default function NewsletterForm({ dark = false }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ busy: false, msg: '', err: false });
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, msg: '', err: false });
    try {
      const r = await api('/newsletter', { method: 'POST', body: { email } });
      setState({ busy: false, msg: r.message, err: false });
      setEmail('');
    } catch (er) { setState({ busy: false, msg: er.errors?.[0]?.message || er.message, err: true }); }
  };
  return (
    <form onSubmit={submit} noValidate>
      <div className="flex">
        <label htmlFor={`nl-${dark}`} className="sr-only">Email address</label>
        <input id={`nl-${dark}`} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address"
          className={`min-w-0 flex-1 border px-4 py-3 text-sm outline-none ${dark ? 'border-beige/40 bg-transparent text-ivory placeholder:text-beige/60' : 'border-beige bg-white'}`} />
        <button disabled={state.busy} className={`px-6 text-xs uppercase tracking-luxe ${dark ? 'bg-gold text-espresso' : 'bg-espresso text-ivory'}`}>{state.busy ? '…' : 'Join'}</button>
      </div>
      {state.msg && <p role="status" className={`mt-2 text-xs ${state.err ? 'text-red-400' : 'text-gold'}`}>{state.msg}</p>}
    </form>
  );
}
