'use client';
import Link from 'next/link';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';

function Verify() {
  const token = useSearchParams().get('token') || '';
  const [state, setState] = useState(token ? 'checking' : 'invalid');
  const ran = useRef(false);
  useEffect(() => {
    if (!token || ran.current) return;
    ran.current = true; // a token works once; avoid a second call in React strict mode
    api(`/auth/verify-email?token=${encodeURIComponent(token)}`).then(() => setState('ok')).catch(() => setState('invalid'));
  }, [token]);

  if (state === 'checking') return <p className="text-sm text-ink/70">Verifying your email…</p>;
  if (state === 'ok') return (<><p className="text-ink/80">Thank you. Your email address is verified.</p><Link href="/shop" className="btn-primary mt-8">Explore KASHÉ</Link></>);
  return (<><p className="text-ink/80">This verification link is invalid or has already been used.</p><p className="mt-2 text-sm text-ink/60">You can request a new link from your account page.</p><Link href="/account" className="btn-outline mt-8">My account</Link></>);
}

export default function VerifyEmail() {
  return (
    <div className="container-x max-w-xl py-24 text-center">
      <div className="mx-auto mb-6 h-px w-16 bg-gold" />
      <h1 className="mb-6 text-4xl">Email verification</h1>
      <Suspense><Verify /></Suspense>
    </div>
  );
}
