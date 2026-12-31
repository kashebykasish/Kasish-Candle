import { safe } from '@/lib/api';

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export default async function sitemap() {
  const [cats, prods, blog] = await Promise.all([safe('/categories'), safe('/products?limit=60'), safe('/blog?limit=30')]);
  const fixed = ['', '/shop', '/blog', '/about', '/our-story', '/contact', '/faq', '/shipping-policy', '/return-refund-policy', '/privacy-policy', '/terms-and-conditions', '/candle-care-guide'];
  return [
    ...fixed.map((p) => ({ url: `${SITE}${p}` })),
    ...(cats?.categories || []).map((c) => ({ url: `${SITE}/shop/${c.slug}` })),
    ...(prods?.products || []).map((p) => ({ url: `${SITE}/products/${p.slug}`, lastModified: p.updatedAt })),
    ...(blog?.posts || []).map((p) => ({ url: `${SITE}/blog/${p.slug}`, lastModified: p.publishedAt })),
  ];
}
