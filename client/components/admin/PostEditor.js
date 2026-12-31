'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Minus, Quote } from 'lucide-react';
import { api } from '@/lib/api';
import { renderMarkdown } from '@/lib/markdown';
import { useStore } from '@/context/Providers';
import { Card, Field, Toggle, btnGhost, btnPrimary, errMsg, inputCls, uploadImages } from './ui';

const toLocalInput = (d) => (d ? new Date(new Date(d).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

function toForm(p) {
  return {
    title: p?.title || '', slug: p?.slug || '', excerpt: p?.excerpt || '', content: p?.content || '',
    coverImage: p?.coverImage?.url ? { url: p.coverImage.url, publicId: p.coverImage.publicId, alt: p.coverImage.alt || '' } : null,
    author: p?.author || 'KASHÉ', tags: (p?.tags || []).join(', '), status: p?.status || 'draft',
    publishedAt: toLocalInput(p?.publishedAt), isFeatured: !!p?.isFeatured, seoTitle: p?.seo?.title || '', seoDescription: p?.seo?.description || '',
  };
}

export default function PostEditor({ post }) {
  const router = useRouter();
  const { toast } = useStore();
  const [f, setF] = useState(() => toForm(post));
  const [saved, setSaved] = useState(post || null);
  const [tab, setTab] = useState('write');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ta = useRef(null);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));

  /** Wraps the selection (or inserts at the cursor) in the textarea. */
  const insert = (before, after = '', placeholder = '', block = false) => {
    const el = ta.current;
    const { selectionStart: a, selectionEnd: b, value } = el;
    const sel = value.slice(a, b) || placeholder;
    const pre = block && a > 0 && value[a - 1] !== '\n' ? '\n\n' : '';
    const next = value.slice(0, a) + pre + before + sel + after + value.slice(b);
    setF((s) => ({ ...s, content: next }));
    requestAnimationFrame(() => { el.focus(); const start = a + pre.length + before.length; el.setSelectionRange(start, start + sel.length); });
  };
  const insertLink = () => { const url = prompt('Link address (https://… or /shop)'); if (url) insert('[', `](${url})`, 'link text'); };
  const insertImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { const [img] = await uploadImages([file], 'blog'); insert('![', `](${img.url})`, 'Image description', true); }
    catch (er) { toast(er.message, 'error'); const url = prompt('Upload is not available. Paste an image URL instead:'); if (url) insert('![', `](${url})`, 'Image description', true); }
  };
  const uploadCover = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { const [img] = await uploadImages([file], 'blog'); setF((s) => ({ ...s, coverImage: { ...img, alt: s.title } })); } catch (er) { toast(er.message, 'error'); }
  };

  const save = async (nextStatus) => {
    setError('');
    const status = nextStatus || f.status;
    const body = {
      title: f.title, slug: f.slug || undefined, excerpt: f.excerpt, content: f.content, author: f.author || 'KASHÉ',
      coverImage: f.coverImage?.url ? f.coverImage : null,
      tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean), status, isFeatured: f.isFeatured,
      publishedAt: f.publishedAt ? new Date(f.publishedAt).toISOString() : status === 'published' ? undefined : null,
      seo: { title: f.seoTitle || undefined, description: f.seoDescription || undefined },
    };
    setBusy(true);
    try {
      const r = saved
        ? await api(`/admin/blog/${saved._id}`, { method: 'PUT', body })
        : await api('/admin/blog', { method: 'POST', body });
      setSaved(r.post);
      setF(toForm(r.post));
      toast(status === 'published' ? (new Date(r.post.publishedAt) > new Date() ? 'Article scheduled' : 'Article published') : 'Draft saved');
      if (!saved) router.replace(`/admin/blog/${r.post._id}`);
    } catch (er) { setError(errMsg(er)); }
    setBusy(false);
  };

  const tools = [
    [Heading2, 'Heading', () => insert('## ', '', 'Heading', true)],
    [Heading3, 'Sub-heading', () => insert('### ', '', 'Sub-heading', true)],
    [Bold, 'Bold', () => insert('**', '**', 'bold text')],
    [Italic, 'Italic', () => insert('*', '*', 'italic text')],
    [Link2, 'Link', insertLink],
    [List, 'Bullet list', () => insert('- ', '', 'List item', true)],
    [ListOrdered, 'Numbered list', () => insert('1. ', '', 'List item', true)],
    [Quote, 'Quote', () => insert('> ', '', 'Quote', true)],
    [Minus, 'Divider', () => insert('---\n\n', '', '', true)],
  ];
  const isPublished = saved?.status === 'published';

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        <Card>
          <div className="space-y-4">
            <input aria-label="Title" placeholder="Article title" value={f.title} onChange={set('title')} className="w-full border-0 border-b border-beige bg-transparent pb-2 font-serif text-3xl text-espresso outline-none focus:border-gold" />
            <Field label="Excerpt" hint="A short summary shown on the blog list and in search results (max 400 characters)">
              <textarea rows={2} maxLength={400} className={inputCls} value={f.excerpt} onChange={set('excerpt')} />
            </Field>
          </div>
        </Card>

        <Card pad={false}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-beige/70 px-3 py-2">
            <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Formatting">
              {tools.map(([Icon, label, fn]) => (
                <button key={label} type="button" title={label} aria-label={label} onClick={fn} disabled={tab !== 'write'} className="rounded p-2 hover:bg-ivory disabled:opacity-30"><Icon size={16} /></button>
              ))}
              <label title="Insert image" className={`cursor-pointer rounded p-2 hover:bg-ivory ${tab !== 'write' ? 'pointer-events-none opacity-30' : ''}`}>
                <ImagePlus size={16} /><span className="sr-only">Insert image</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={insertImage} />
              </label>
            </div>
            <div className="flex text-xs" role="tablist">
              {['write', 'preview'].map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded px-3 py-1.5 capitalize ${tab === t ? 'bg-espresso text-ivory' : 'hover:bg-ivory'}`}>{t}</button>)}
            </div>
          </div>
          {tab === 'write' ? (
            <textarea ref={ta} aria-label="Article content" value={f.content} onChange={set('content')} rows={24}
              placeholder={'Start writing…\n\n## A heading\n\nA paragraph with **bold** and *italic* text and a [link](/shop).\n\n- A list item\n\n> A beautiful quote'}
              className="block w-full resize-y border-0 p-5 font-mono text-sm leading-relaxed outline-none" />
          ) : (
            <div className="min-h-[480px] bg-ivory/40 p-8">
              {f.content.trim() ? <div className="article mx-auto max-w-2xl" dangerouslySetInnerHTML={{ __html: renderMarkdown(f.content) }} /> : <p className="text-center text-sm text-ink/50">Nothing to preview yet.</p>}
            </div>
          )}
          <p className="border-t border-beige/70 px-5 py-2 text-[11px] text-ink/50">
            Use the toolbar, or type: <code>## Heading</code>, <code>**bold**</code>, <code>*italic*</code>, <code>[text](link)</code>, <code>- list</code>, <code>&gt; quote</code>. Leave an empty line between paragraphs.
          </p>
        </Card>
      </div>

      <div className="space-y-6">
        <Card title="Publish">
          <div className="space-y-4">
            <p className="text-sm">Status: <strong>{isPublished ? (new Date(saved.publishedAt) > new Date() ? 'Scheduled' : 'Published') : 'Draft'}</strong></p>
            <Field label="Publish date" hint="Leave empty to publish now. Pick a future date to schedule.">
              <input type="datetime-local" className={inputCls} value={f.publishedAt} onChange={set('publishedAt')} />
            </Field>
            <Toggle checked={f.isFeatured} onChange={set('isFeatured')} label="Featured" hint="Shown first on the blog page" />
            {error && <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
            <div className="flex flex-col gap-2">
              <button type="button" disabled={busy || !f.title.trim()} onClick={() => save('published')} className={btnPrimary}>{busy ? 'Saving…' : isPublished ? 'Update' : 'Publish'}</button>
              <button type="button" disabled={busy || !f.title.trim()} onClick={() => save('draft')} className={btnGhost}>{isPublished ? 'Unpublish (move to drafts)' : 'Save draft'}</button>
              {saved && <a href={`/blog/${saved.slug}`} target="_blank" rel="noreferrer" className="text-center text-xs underline">{isPublished ? 'View on website' : 'Preview on website'}</a>}
            </div>
          </div>
        </Card>

        <Card title="Cover image">
          <div className="aspect-[16/9] overflow-hidden rounded bg-beige/40">{f.coverImage?.url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={f.coverImage.url} alt="" className="h-full w-full object-cover" />}</div>
          <div className="mt-3 flex gap-2">
            <input aria-label="Cover image URL" placeholder="Paste image URL (https://…)" className={inputCls} value={f.coverImage?.url || ''} onChange={(e) => setF((s) => ({ ...s, coverImage: e.target.value ? { url: e.target.value, alt: s.title } : null }))} />
            <label className={`${btnGhost} cursor-pointer`}>Upload<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={uploadCover} /></label>
          </div>
          {f.coverImage?.url && <Field label="Image description (alt text)" className="mt-3"><input className={inputCls} value={f.coverImage.alt || ''} onChange={(e) => setF((s) => ({ ...s, coverImage: { ...s.coverImage, alt: e.target.value } }))} /></Field>}
        </Card>

        <Card title="Details">
          <div className="space-y-4">
            <Field label="Tags" hint="Comma separated, e.g. Candle care, Gifting"><input className={inputCls} value={f.tags} onChange={set('tags')} /></Field>
            <Field label="Author"><input className={inputCls} value={f.author} onChange={set('author')} /></Field>
            <Field label="URL" hint={`/blog/${f.slug || '(made from the title)'}`}><input className={inputCls} placeholder="auto" value={f.slug} onChange={set('slug')} /></Field>
          </div>
        </Card>

        <Card title="Search engine (SEO)">
          <div className="space-y-4">
            <Field label="Page title" hint="Max 70 characters. Defaults to the article title."><input maxLength={70} className={inputCls} value={f.seoTitle} onChange={set('seoTitle')} /></Field>
            <Field label="Meta description" hint="Max 170 characters. Defaults to the excerpt."><textarea rows={3} maxLength={170} className={inputCls} value={f.seoDescription} onChange={set('seoDescription')} /></Field>
          </div>
        </Card>
        <Link href="/admin/blog" className="block text-center text-xs underline">← All articles</Link>
      </div>
    </div>
  );
}
