import Link from 'next/link';

export const postDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

export default function PostCard({ post, large = false }) {
  return (
    <article className={`group ${large ? 'md:col-span-2 md:grid md:grid-cols-2 md:items-center md:gap-10' : ''}`}>
      <Link href={`/blog/${post.slug}`} className="block overflow-hidden bg-beige/40" tabIndex={-1} aria-hidden="true">
        <div className={large ? 'aspect-[4/3]' : 'aspect-[3/2]'}>
          {post.coverImage?.url
            ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={post.coverImage.url} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
            : <div className="flex h-full items-center justify-center font-serif text-3xl tracking-[0.3em] text-gold">K</div>}
        </div>
      </Link>
      <div className={large ? 'pt-6 md:pt-0' : 'pt-5'}>
        <p className="text-[11px] uppercase tracking-luxe text-gold">
          {post.tags?.[0] && <span>{post.tags[0]} · </span>}{postDate(post.publishedAt)}
        </p>
        <h3 className={`mt-2 font-serif leading-snug text-espresso ${large ? 'text-3xl md:text-4xl' : 'text-2xl'}`}>
          <Link href={`/blog/${post.slug}`} className="hover:text-gold">{post.title}</Link>
        </h3>
        {post.excerpt && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink/70">{post.excerpt}</p>}
        <p className="mt-4 text-[11px] uppercase tracking-widest text-ink/50">{post.readingMinutes} min read</p>
      </div>
    </article>
  );
}
