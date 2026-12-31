import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { api, safe } from '@/lib/api';
import { renderMarkdown } from '@/lib/markdown';
import PostCard, { postDate } from '@/components/PostCard';
import ShareLinks from '@/components/ShareLinks';

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

async function load(slug) {
  // Forward the session cookie so an admin can preview drafts; everyone else sees published posts only
  const token = cookies().get('kashe_token')?.value;
  if (token) {
    try { return await api(`/blog/${encodeURIComponent(slug)}`, { headers: { Cookie: `kashe_token=${token}` } }); } catch { return null; }
  }
  return safe(`/blog/${encodeURIComponent(slug)}`, { revalidate: 60 });
}

export async function generateMetadata({ params }) {
  const d = await load(params.slug);
  const p = d?.post;
  if (!p) return { title: 'Article not found' };
  const description = p.seo?.description || p.excerpt;
  return {
    title: p.seo?.title || p.title,
    description,
    alternates: { canonical: `/blog/${p.slug}` },
    robots: d.preview ? { index: false } : undefined,
    openGraph: { type: 'article', title: p.title, description, publishedTime: p.publishedAt, images: p.coverImage?.url ? [p.coverImage.url] : [] },
  };
}

export default async function Article({ params }) {
  const d = await load(params.slug);
  if (!d?.post) notFound();
  const { post: p, related, preview } = d;
  const url = `${SITE}/blog/${p.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.excerpt,
    image: p.coverImage?.url ? [p.coverImage.url] : undefined, datePublished: p.publishedAt, dateModified: p.updatedAt,
    author: { '@type': 'Organization', name: p.author || 'KASHÉ' }, publisher: { '@type': 'Organization', name: 'KASHÉ' },
    mainEntityOfPage: url,
  };

  return (
    <article>
      {!preview && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />}
      {preview && (
        <div className="bg-gold/20 py-2 text-center text-xs uppercase tracking-widest text-espresso">
          Preview: this article is a {p.status === 'draft' ? 'draft' : 'scheduled post'} and is not visible to customers. <Link href={`/admin/blog/${p._id}`} className="underline">Edit</Link>
        </div>
      )}
      <header className="container-x max-w-3xl pb-10 pt-16 text-center">
        <nav aria-label="Breadcrumb" className="mb-6 text-[11px] uppercase tracking-luxe text-ink/50"><Link href="/blog" className="hover:text-gold">Blog</Link>{p.tags?.[0] && <> / <Link href={`/blog?tag=${encodeURIComponent(p.tags[0])}`} className="hover:text-gold">{p.tags[0]}</Link></>}</nav>
        <h1 className="text-4xl leading-tight md:text-6xl">{p.title}</h1>
        {p.excerpt && <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink/70">{p.excerpt}</p>}
        <p className="mt-8 text-[11px] uppercase tracking-luxe text-gold">{p.author} · {postDate(p.publishedAt || p.updatedAt)} · {p.readingMinutes} min read</p>
      </header>

      {p.coverImage?.url && (
        <div className="container-x max-w-5xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.coverImage.url} alt={p.coverImage.alt || p.title} className="aspect-[16/9] w-full object-cover" />
        </div>
      )}

      <div className="container-x max-w-2xl py-14">
        <div className="article" dangerouslySetInnerHTML={{ __html: renderMarkdown(p.content) }} />

        <footer className="mt-16 flex flex-wrap items-center justify-between gap-6 border-t border-beige pt-8">
          {p.tags?.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Tags">
              {p.tags.map((t) => <li key={t}><Link href={`/blog?tag=${encodeURIComponent(t)}`} className="border border-beige px-3 py-1 text-[11px] uppercase tracking-widest hover:border-gold">{t}</Link></li>)}
            </ul>
          )}
          <ShareLinks url={url} title={p.title} />
        </footer>
      </div>

      {related?.length > 0 && (
        <section className="bg-white py-20">
          <div className="container-x">
            <h2 className="mb-12 text-center text-3xl uppercase tracking-[0.12em]">Keep reading</h2>
            <div className="grid gap-x-8 gap-y-14 md:grid-cols-3">{related.map((r) => <PostCard key={r._id} post={r} />)}</div>
          </div>
        </section>
      )}
    </article>
  );
}
