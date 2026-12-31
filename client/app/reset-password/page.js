'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';

function ResetForm() {
  const token = useSearchParams().get('token') || '';
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [state, setState] = useState({ busy: false, err: '', done: '' });

  const submit = async (e) => {
    e.preventDefault();
    if (pw !== pw2) return setState({ busy: false, err: 'Passwords do not match', done: '' });
    setState({ busy: true, err: '', done: '' });
    try { const r = await api('/auth/reset-password', { method: 'POST', body: { token, password: pw } }); setState({ busy: false, err: '', done: r.message }); }
    catch (er) { setState({ busy: false, err: er.errors?.[0]?.message || er.message, done: '' }); }
  };

  if (!token) return <p className="text-center text-sm">This reset link is incomplete. <Link href="/forgot-password" className="underline">Request a new one</Link>.</p>;
  if (state.done) return <div className="text-center"><p className="text-sm text-gold" role="status">{state.done}</p><Link href="/login" className="btn-primary mt-6">Sign in</Link></div>;
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div><label htmlFor="pw" className="label">New password</label><input id="pw" type="password" autoComplete="new-password" required className="input" value={pw} onChange={(e) => setPw(e.target.value)} />
        <p className="mt-1 text-[11px] text-ink/50">At least 8 characters, with a letter and a number.</p></div>
      <div><label htmlFor="pw2" className="label">Confirm new password</label><input id="pw2" type="password" autoComplete="new-password" required className="input" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
      {state.err && <p className="field-error" role="alert">{state.err}</p>}
      <button disabled={state.busy} className="btn-primary w-full">{state.busy ? 'Saving…' : 'Set new password'}</button>
      <p className="text-center text-xs"><Link href="/forgot-password" className="underline">Link expired? Request a new one</Link></p>
    </form>
  );
}

export default function ResetPassword() {
  return (
    <div className="container-x flex justify-center py-20">
      <div className="w-full max-w-md border border-beige bg-white p-8 md:p-10">
        <h1 className="mb-6 text-center text-3xl">Choose a new password</h1>
        <Suspense><ResetForm /></Suspense>
      </div>
    </div>
  );
}
