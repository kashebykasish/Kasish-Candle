'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { useStore } from '@/context/Providers';
import { Badge, Card, Empty, ErrorText, Loading, PageHeader, btnDanger, btnPrimary, date, errMsg, inputCls, useLoad } from '@/components/admin/ui';

export default function AdminBlog() {
  const { toast } = useStore();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const { data, error, loading, reload } = useLoad(`/admin/blog${status ? `?status=${status}` : ''}`);
  const posts = (data?.posts || []).filter((p) => !q || p.title.toLowerCase().includes(q.toLowerCase()));

  const remove = async (p) => {
    if (!confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    try { await api(`/admin/blog/${p._id}`, { method: 'DELETE' }); toast('Article deleted'); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  };
  const state = (p) => {
    if (p.status === 'draft') return <Badge>Draft</Badge>;
    if (p.publishedAt && new Date(p.publishedAt) > new Date()) return <Badge tone="blue">Scheduled</Badge>;
    return <Badge tone="green">Published</Badge>;
  };

  return (
    <>
      <PageHeader title="Blog" subtitle="Articles shown on the website’s Blog page" actions={<Link href="/admin/blog/new" className={btnPrimary}><Plus size={16} /> New article</Link>} />
      <Card pad={false}>
        <div className="flex flex-wrap gap-3 border-b border-beige/70 p-4">
          <div className="relative min-w-[200px] flex-1"><Search size={15} className="absolute left-3 top-2.5 text-ink/40" /><input aria-label="Search articles" placeholder="Search by title" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputCls} pl-9`} /></div>
          <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputCls} w-auto`}><option value="">All</option><option value="published">Published</option><option value="draft">Drafts</option></select>
        </div>
        {loading ? <div className="p-4"><Loading /></div> : error ? <div className="p-4"><ErrorText>{error}</ErrorText></div> : !posts.length ? (
          <Empty>No articles yet. <Link href="/admin/blog/new" className="underline">Write your first one</Link>.</Empty>
        ) : (
          <ul className="divide-y divide-beige/60">
            {posts.map((p) => (
              <li key={p._id} className="flex flex-wrap items-center gap-4 px-4 py-3">
                <span className="h-14 w-20 shrink-0 overflow-hidden rounded bg-beige/40">{p.coverImage?.url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.coverImage.url} alt="" className="h-full w-full object-cover" />}</span>
                <div className="min-w-[200px] flex-1">
                  <Link href={`/admin/blog/${p._id}`} className="font-medium hover:underline">{p.title}</Link>
                  <p className="text-xs text-ink/50">{p.status === 'published' ? `Publishes ${date(p.publishedAt)}` : `Edited ${date(p.updatedAt)}`} · {p.readingMinutes} min read{p.tags?.length ? ` · ${p.tags.join(', ')}` : ''}</p>
                </div>
                {p.isSample && <Badge>Sample</Badge>}
                {p.isFeatured && <Badge tone="gold">Featured</Badge>}
                {state(p)}
                <div className="flex gap-2">
                  <a href={`/blog/${p.slug}`} target="_blank" rel="noreferrer" className="rounded border border-beige px-3 py-1.5 text-xs hover:border-gold">{p.status === 'published' ? 'View' : 'Preview'}</a>
                  <Link href={`/admin/blog/${p._id}`} className="rounded border border-beige px-3 py-1.5 text-xs hover:border-gold">Edit</Link>
                  <button onClick={() => remove(p)} className={`${btnDanger} !px-3 !py-1.5 text-xs`}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
