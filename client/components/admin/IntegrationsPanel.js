'use client';
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useStore } from '@/context/Providers';
import { Card, btnGhost, inputCls, useLoad } from './ui';

const Row = ({ ok, label, detail }) => (
  <li className="flex items-start gap-2">
    {ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-green-700" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0 text-gold" />}
    <span>{label}<span className="block break-words text-[11px] text-ink/55">{detail}</span></span>
  </li>
);

export default function IntegrationsPanel({ flags }) {
  const { user, toast } = useStore();
  const { data, loading, reload } = useLoad('/admin/integrations');
  const [to, setTo] = useState('');
  const [sending, setSending] = useState(false);

  const sendTest = async () => {
    setSending(true);
    try { toast((await api('/admin/integrations/test-email', { method: 'POST', body: { to: to || user.email } })).message); }
    catch (e) { toast(e.message, 'error'); }
    setSending(false);
  };

  const smtp = data?.smtp;
  const rz = data?.razorpay;
  return (
    <Card title="Integrations" actions={<button onClick={reload} disabled={loading} className="text-xs underline">{loading ? 'Checking…' : 'Run checks'}</button>}>
      {loading && !data ? <p className="flex items-center gap-2 text-sm text-ink/60"><Loader2 size={14} className="animate-spin" /> Checking connections…</p> : (
        <ul className="space-y-3 text-sm">
          <Row ok={smtp?.ok} label={smtp?.paused ? 'Email (SMTP): paused' : 'Email (SMTP)'} detail={smtp?.ok ? `Connected · sending as ${smtp.from}` : smtp?.paused ? 'No emails are being sent. Set EMAIL_ENABLED=true in the server settings to turn email back on.' : smtp?.error} />
          <Row ok={rz?.ok} label="Razorpay payments" detail={rz?.ok ? `Keys valid · ${rz.mode === 'live' ? 'LIVE mode (real money)' : 'TEST mode (no real money)'}` : rz?.error} />
          <Row ok={rz?.webhook} label="Razorpay webhook" detail={rz?.webhook ? 'Secret set' : 'Not set. Add it after the site is live (see docs/INTEGRATIONS.md)'} />
          <Row ok={flags?.cloudinary} label="Image uploads (Cloudinary)" detail={flags?.cloudinary ? 'Configured' : 'Not configured: paste image links for now'} />
          <Row ok={flags?.shiprocket} label="Shiprocket shipping" detail={flags?.shiprocket ? 'Configured' : 'Optional: enter courier details manually'} />
        </ul>
      )}
      {smtp?.ok && (
        <div className="mt-5 border-t border-beige pt-4">
          <p className="mb-2 text-xs font-medium text-espresso/80">Send a test email</p>
          <div className="flex gap-2">
            <input aria-label="Test email recipient" type="email" placeholder={user?.email} value={to} onChange={(e) => setTo(e.target.value)} className={inputCls} />
            <button onClick={sendTest} disabled={sending} className={btnGhost}>{sending ? 'Sending…' : 'Send'}</button>
          </div>
        </div>
      )}
    </Card>
  );
}
