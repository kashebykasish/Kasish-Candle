'use client';
import { useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '@/lib/api';
import { Badge, Card, Empty, ErrorText, Loading, PageHeader, btnGhost, dateTime, useLoad } from '@/components/admin/ui';

const TONE = { new: 'gold', replied: 'green', closed: 'gray' };

function Enquiries() {
  const { data, error, loading, reload } = useLoad('/admin/messages');
  const setStatus = async (m, status) => { await api(`/admin/messages/${m._id}`, { method: 'PUT', body: { status } }); reload(); };
  if (loading) return <Loading />;
  if (error) return <ErrorText>{error}</ErrorText>;
  if (!data.messages.length) return <Empty>No messages yet.</Empty>;
  return (
    <ul className="divide-y divide-beige/60">
      {data.messages.map((m) => (
        <li key={m._id} className="py-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-2xl">
              <p className="font-medium">{m.subject || 'Enquiry'} <Badge tone={TONE[m.status]}>{m.status}</Badge></p>
              <p className="mt-1 whitespace-pre-line text-sm">{m.message}</p>
              <p className="mt-2 text-xs text-ink/50">{m.name} · <a className="underline" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject || 'Your enquiry'} – KASHÉ`)}`}>{m.email}</a>{m.phone && ` · ${m.phone}`} · {dateTime(m.createdAt)}</p>
            </div>
            <select aria-label="Message status" value={m.status} onChange={(e) => setStatus(m, e.target.value)} className="rounded border border-beige bg-white px-2 py-1 text-sm"><option value="new">New</option><option value="replied">Replied</option><option value="closed">Closed</option></select>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Subscribers() {
  const { data, error, loading } = useLoad('/admin/newsletter');
  if (loading) return <Loading />;
  if (error) return <ErrorText>{error}</ErrorText>;
  const subs = data.subscribers.filter((s) => s.isSubscribed);
  const exportCsv = () => {
    const csv = 'email,subscribed_on\n' + subs.map((s) => `${s.email},${new Date(s.createdAt).toISOString().slice(0, 10)}`).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'kashe-newsletter-subscribers.csv';
    a.click();
  };
  return (
    <>
      <div className="mb-4 flex items-center justify-between"><p className="text-sm text-ink/60">{subs.length} subscribers</p>{subs.length > 0 && <button onClick={exportCsv} className={btnGhost}><Download size={15} /> Export CSV</button>}</div>
      {!subs.length ? <Empty>No subscribers yet.</Empty> : <ul className="divide-y divide-beige/60 text-sm">{subs.map((s) => <li key={s._id} className="flex justify-between py-2"><span>{s.email}</span><span className="text-ink/50">{dateTime(s.createdAt)}</span></li>)}</ul>}
    </>
  );
}

export default function Messages() {
  const [tab, setTab] = useState('enquiries');
  return (
    <>
      <PageHeader title="Messages" subtitle="Contact form enquiries and newsletter sign-ups" />
      <div className="mb-4 flex gap-6 border-b border-beige text-sm" role="tablist">
        {[['enquiries', 'Enquiries'], ['newsletter', 'Newsletter']].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px border-b-2 pb-2 ${tab === k ? 'border-gold text-espresso' : 'border-transparent text-ink/50'}`}>{l}</button>)}
      </div>
      <Card>{tab === 'enquiries' ? <Enquiries /> : <Subscribers />}</Card>
    </>
  );
}
