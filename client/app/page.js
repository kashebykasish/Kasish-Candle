import Link from 'next/link';
import { safe } from '@/lib/api';
import ProductCard from '@/components/ProductCard';
import { EmptyState, SectionHeading } from '@/components/ui';
import NewsletterForm from '@/components/NewsletterForm';
import Reveal from '@/components/Reveal';
import PostCard from '@/components/PostCard';
import Instagram from '@/components/InstagramIcon';

export const revalidate = 60;

const WHY = [
  ['Thoughtfully selected', 'Ingredients chosen with care for a beautiful fragrance experience.'],
  ['Elegant gifting', 'Designed to be given and received with delight.'],
  ['Considered packaging', 'Carefully designed from the first look to the last.'],
  ['Quality-focused craft', 'Every detail considered, every piece made with intention.'],
];

export default async function Home() {
  const [cats, best, settings, reviews, blog] = await Promise.all([
    safe('/categories'), safe('/products?bestSeller=true&limit=4'), safe('/settings/public'), safe('/reviews/featured'), safe('/blog?limit=3'),
  ]);
  const posts = blog?.posts || [];
  const categories = cats?.categories || [];
  const products = best?.products || [];
  const s = settings?.settings;
  const comingSoon = s?.store?.comingSoon;
  const banner = s?.banners?.[0];
  const insta = s?.social?.instagram || 'https://www.instagram.com/kashebykasish';

  return (
    <>
      <section className="relative flex min-h-[78vh] items-center justify-center overflow-hidden bg-espresso text-center">
        {banner?.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={banner.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />}
        <div className="absolute inset-0 bg-gradient-to-b from-espresso/40 to-espresso/70" />
        <div className="container-x relative py-24">
          <Reveal><p className="eyebrow mb-6">Kashé by Kasish</p></Reveal>
          <Reveal delay={0.1}><h1 className="font-serif text-5xl uppercase tracking-[0.18em] text-ivory md:text-8xl">{banner?.title || 'Scent the moment.'}</h1></Reveal>
          <Reveal delay={0.2}><p className="mx-auto mt-6 max-w-lg text-base text-beige md:text-lg">{banner?.subtitle || 'Thoughtfully crafted fragrances for beautiful spaces.'}</p></Reveal>
          <Reveal delay={0.3}>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href="/shop" className="btn-gold">Shop collection</Link>
              <Link href="/our-story" className="btn border border-ivory text-ivory hover:bg-ivory hover:text-espresso">Discover our story</Link>
            </div>
          </Reveal>
        </div>
      </section>

      {comingSoon && (
        <section className="bg-white py-14 text-center">
          <div className="container-x max-w-xl">
            <p className="eyebrow mb-3">Coming soon</p>
            <p className="mb-6 text-sm text-ink/70">{s?.store?.comingSoonMessage}</p>
            <NewsletterForm />
          </div>
        </section>
      )}

      <section className="container-x py-24">
        <SectionHeading eyebrow="Collections" title="Shop by category" />
        {categories.length ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            {categories.map((c) => (
              <Link key={c._id} href={`/shop/${c.slug}`} className="group relative block aspect-[3/4] overflow-hidden bg-beige/40">
                {c.image?.url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={c.image.url} alt={c.image.alt || c.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />}
                <div className="absolute inset-0 flex items-end bg-gradient-to-t from-espresso/70 via-transparent p-5">
                  <span className="font-serif text-xl text-ivory">{c.name}</span>
                </div>
              </Link>
            ))}
          </div>
        ) : <EmptyState title="Collections are on their way" text="Our categories will appear here shortly." />}
      </section>

      <section className="bg-white py-24">
        <div className="container-x">
          <SectionHeading eyebrow="Favourites" title="Best sellers" />
          {products.length ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">{products.map((p) => <ProductCard key={p._id} product={p} />)}</div>
          ) : <EmptyState title="Our first collection is being finalised" text="Check back soon, or join our list below to be the first to know." cta={['Explore the shop', '/shop']} />}
        </div>
      </section>

      <section className="container-x py-28 text-center">
        <Reveal>
          <p className="eyebrow mb-4">Our philosophy</p>
          <h2 className="mx-auto max-w-3xl text-3xl uppercase leading-snug tracking-[0.12em] md:text-5xl">More than a scent. It&apos;s a feeling.</h2>
          <p className="mx-auto mt-6 max-w-xl text-ink/70">Every fragrance tells a story. Discover thoughtfully crafted candles designed to bring warmth, comfort and elegance into your everyday moments.</p>
          <Link href="/about" className="btn-outline mt-10">About KASHÉ</Link>
        </Reveal>
      </section>

      <section className="bg-espresso py-24 text-ivory">
        <div className="container-x">
          <div className="mb-14 text-center"><p className="eyebrow mb-3">Why KASHÉ</p><h2 className="text-3xl uppercase tracking-[0.12em] !text-ivory md:text-4xl">Why choose KASHÉ?</h2></div>
          <div className="grid gap-10 text-center sm:grid-cols-2 lg:grid-cols-4">
            {WHY.map(([t, d]) => (<div key={t}><div className="mx-auto mb-5 h-px w-10 bg-gold" /><h3 className="mb-2 font-serif text-xl !text-ivory">{t}</h3><p className="text-sm text-beige">{d}</p></div>))}
          </div>
        </div>
      </section>

      <section className="flex min-h-[50vh] items-center justify-center bg-beige/50 px-5 py-24 text-center">
        <Reveal><h2 className="max-w-3xl text-3xl uppercase tracking-[0.14em] md:text-5xl">Make every moment feel special.</h2>
          <Link href="/shop" className="btn-primary mt-10">Shop now</Link></Reveal>
      </section>

      {reviews?.reviews?.length > 0 && (
        <section className="container-x py-24">
          <SectionHeading eyebrow="Reviews" title="Loved by our customers" />
          <div className="grid gap-8 md:grid-cols-3">
            {reviews.reviews.slice(0, 3).map((r) => (
              <figure key={r._id} className="border border-beige bg-white p-8 text-center">
                <div className="text-gold" aria-label={`${r.rating} out of 5`}>{'★'.repeat(r.rating)}</div>
                <blockquote className="mt-4 text-sm leading-relaxed">&ldquo;{r.comment}&rdquo;</blockquote>
                <figcaption className="mt-4 text-[11px] uppercase tracking-luxe text-espresso">{r.name} · Verified purchase</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {posts.length > 0 && (
        <section className="bg-white py-24">
          <div className="container-x">
            <SectionHeading eyebrow="From the blog" title="Stories & rituals" />
            <div className="grid gap-x-8 gap-y-14 md:grid-cols-3">{posts.map((p) => <PostCard key={p._id} post={p} />)}</div>
            <div className="mt-12 text-center"><Link href="/blog" className="btn-outline">Read the blog</Link></div>
          </div>
        </section>
      )}

      <section className="container-x py-24 text-center">
        <SectionHeading eyebrow={s?.social?.instagramHandle || '@kashebykasish'} title="Follow the art of scent." />
        {s?.instagramPosts?.length > 0 && (
          <div className="mb-8 grid grid-cols-2 gap-2 md:grid-cols-4">
            {s.instagramPosts.slice(0, 4).map((p, i) => (
              <a key={i} href={p.link || insta} target="_blank" rel="noopener noreferrer" className="block aspect-square overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt="KASHÉ on Instagram" loading="lazy" className="h-full w-full object-cover transition duration-700 hover:scale-105" />
              </a>
            ))}
          </div>
        )}
        <a href={insta} target="_blank" rel="noopener noreferrer" className="btn-outline"><Instagram size={16} /> Follow on Instagram</a>
      </section>

      <section className="bg-white py-24 text-center">
        <div className="container-x max-w-xl">
          <h2 className="text-3xl uppercase tracking-[0.12em]">A little fragrance in your inbox.</h2>
          <p className="mb-8 mt-3 text-sm text-ink/70">Be the first to hear about new collections.</p>
          <NewsletterForm />
        </div>
      </section>
    </>
  );
}
