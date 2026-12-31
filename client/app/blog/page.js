import Link from 'next/link';
import { safe } from '@/lib/api';
import PostCard from '@/components/PostCard';
import { EmptyState, PageHero } from '@/components/ui';

export const revalidate = 60;
export const metadata = {
  title: 'Blog',
  description: 'Stories, candle care tips and fragrance inspiration from KASHÉ.',
  alternates: { canonical: '/blog' },
};

export default async function Blog({ searchParams }) {
  const tag = typeof searchParams.tag === 'string' ? searchParams.tag : '';
  const page = Math.max(1, parseInt(searchParams.page, 10) || 1);
  const qs = new URLSearchParams({ page, limit: 9, ...(tag && { tag }) });
  const data = await safe(`/blog?${qs}`, { revalidate: 60 });
  const posts = data?.posts || [];
  const link = (p) => `/blog?${new URLSearchParams({ ...(tag && { tag }), ...(p > 1 && { page: p }) })}`;

  return (
    <>
      <PageHero title="Blog" subtitle="Stories, rituals and fragrance notes from the world of KASHÉ." />
      <div className="container-x py-14">
        {data?.tags?.length > 0 && (
          <nav aria-label="Topics" className="mb-12 flex flex-wrap justify-center gap-2">
            <Link href="/blog" className={`border px-4 py-1.5 text-[11px] uppercase tracking-widest ${!tag ? 'border-espresso bg-espresso text-ivory' : 'border-beige hover:border-gold'}`}>All</Link>
            {data.tags.map((t) => (
              <Link key={t} href={`/blog?tag=${encodeURIComponent(t)}`} aria-current={tag === t ? 'page' : undefined}
                className={`border px-4 py-1.5 text-[11px] uppercase tracking-widest ${tag === t ? 'border-espresso bg-espresso text-ivory' : 'border-beige hover:border-gold'}`}>{t}</Link>
            ))}
          </nav>
        )}

        {!posts.length ? (
          <EmptyState title={tag ? `No stories tagged “${tag}” yet` : 'Our first stories are on their way'} text="Candle care tips, fragrance inspiration and behind-the-scenes notes will appear here soon." cta={tag ? ['All stories', '/blog'] : ['Explore the shop', '/shop']} />
        ) : (
          <div className="grid gap-x-8 gap-y-16 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((p, i) => (
              <div key={p._id} className={i === 0 && page === 1 && !tag ? 'md:col-span-2 lg:col-span-3' : ''}>
                <PostCard post={p} large={i === 0 && page === 1 && !tag} />
              </div>
            ))}
          </div>
        )}

        {data?.pages > 1 && (
          <nav aria-label="Pagination" className="mt-16 flex items-center justify-center gap-6 text-xs uppercase tracking-luxe">
            {page > 1 ? <Link href={link(page - 1)}>← Newer</Link> : <span className="opacity-30">← Newer</span>}
            <span>{page} / {data.pages}</span>
            {page < data.pages ? <Link href={link(page + 1)}>Older →</Link> : <span className="opacity-30">Older →</span>}
          </nav>
        )}
      </div>
    </>
  );
}
