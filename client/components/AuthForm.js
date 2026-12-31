'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import { useStore } from '@/context/Providers';

const email = z.string().trim().email('Enter a valid email');
const password = z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number');
const SCHEMAS = {
  login: z.object({ email, password: z.string().min(1, 'Enter your password') }),
  register: z.object({ name: z.string().trim().min(2, 'Enter your name'), email, password }),
  forgot: z.object({ email }),
};
const COPY = {
  login: ['Welcome back', 'Sign in', '/auth/login'],
  register: ['Create your account', 'Create account', '/auth/register'],
  forgot: ['Reset your password', 'Send reset link', '/auth/forgot-password'],
};

export default function AuthForm({ mode }) {
  const { afterAuth } = useStore();
  const router = useRouter();
  const next = useSearchParams().get('next');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(SCHEMAS[mode]) });
  const [title, cta, endpoint] = COPY[mode];

  const submit = async (values) => {
    setErr(''); setMsg('');
    try {
      const r = await api(endpoint, { method: 'POST', body: values });
      if (mode === 'forgot') return setMsg(r.message);
      await afterAuth(r.user);
      router.push(next && next.startsWith('/') ? next : r.user.role === 'admin' ? '/admin' : '/account');
    } catch (e) { setErr(e.errors?.[0]?.message || e.message); }
  };
  const F = ({ name, label, type = 'text', auto }) => (
    <div><label htmlFor={name} className="label">{label}</label><input id={name} type={type} autoComplete={auto} className="input" aria-invalid={!!errors[name]} {...register(name)} />
      {errors[name] && <p className="field-error" role="alert">{errors[name].message}</p>}</div>
  );
  return (
    <div className="container-x flex justify-center py-20">
      <form onSubmit={handleSubmit(submit)} noValidate className="w-full max-w-md space-y-5 border border-beige bg-white p-8 md:p-10">
        <h1 className="text-center text-3xl">{title}</h1>
        {mode === 'register' && F({ name: 'name', label: 'Full name', auto: 'name' })}
        {F({ name: 'email', label: 'Email', type: 'email', auto: 'email' })}
        {mode !== 'forgot' && F({ name: 'password', label: 'Password', type: 'password', auto: mode === 'login' ? 'current-password' : 'new-password' })}
        {err && <p className="field-error text-center" role="alert">{err}</p>}
        {msg && <p className="text-center text-sm text-gold" role="status">{msg}</p>}
        <button disabled={isSubmitting} className="btn-primary w-full">{isSubmitting ? 'Please wait…' : cta}</button>
        <div className="space-y-1 text-center text-xs">
          {mode === 'login' && <><Link href="/forgot-password" className="underline">Forgot password?</Link><p>New to KASHÉ? <Link href="/register" className="underline">Create an account</Link></p></>}
          {mode === 'register' && <p>Already have an account? <Link href="/login" className="underline">Sign in</Link></p>}
          {mode === 'forgot' && <Link href="/login" className="underline">Back to sign in</Link>}
        </div>
      </form>
    </div>
  );
}
