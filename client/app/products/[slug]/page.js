import { notFound } from 'next/navigation';
import { safe } from '@/lib/api';
import ProductDetail from '@/components/ProductDetail';
import ProductCard from '@/components/ProductCard';

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export async function generateMetadata({ params }) {
  const d = await safe(`/products/${params.slug}`);
  const p = d?.product;
  if (!p) return { title: 'Product not found' };
  const desc = p.seo?.description || p.shortDescription || p.description?.slice(0, 160);
  return {
    title: p.seo?.title || p.name, description: desc, alternates: { canonical: `/products/${p.slug}` },
    openGraph: { title: p.name, description: desc, images: p.images[0] ? [p.images[0].url] : [], type: 'website' },
  };
}

export default async function ProductPage({ params }) {
  const d = await safe(`/products/${params.slug}`, { revalidate: 30 });
  if (!d?.product) notFound();
  const { product: p, related } = d;
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.shortDescription || p.description,
    image: p.images.map((i) => i.url), brand: { '@type': 'Brand', name: 'KASHÉ' },
    ...(p.ratingCount ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.ratingAvg, reviewCount: p.ratingCount } } : {}),
    // Only publish offers that have a real price (unpriced products have no Offer markup)
    offers: p.variants.filter((v) => v.isActive && v.price > 0).map((v) => ({
      '@type': 'Offer', priceCurrency: 'INR', price: v.price, sku: v.sku, url: `${SITE}/products/${p.slug}`,
      availability: v.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ProductDetail product={p} />
      {related?.length > 0 && (
        <section className="container-x py-20">
          <h2 className="mb-10 text-center text-3xl uppercase tracking-[0.12em]">You may also like</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">{related.map((r) => <ProductCard key={r._id} product={r} />)}</div>
        </section>
      )}
    </>
  );
}
