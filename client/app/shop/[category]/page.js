import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { safe } from '@/lib/api';
import ShopView from '@/components/ShopView';
import { PageHero } from '@/components/ui';

export async function generateMetadata({ params }) {
  const c = (await safe('/categories'))?.categories?.find((x) => x.slug === params.category);
  if (!c) return { title: 'Collection' };
  return { title: c.name, description: c.description || `Shop ${c.name} by KASHÉ.`, alternates: { canonical: `/shop/${c.slug}` } };
}

export default async function Category({ params }) {
  const [c, f] = await Promise.all([safe('/categories'), safe('/products/facets')]);
  const cat = c?.categories?.find((x) => x.slug === params.category);
  if (!cat) notFound();
  return (
    <>
      <PageHero title={cat.name} subtitle={cat.description} />
      <Suspense><ShopView category={cat.slug} families={f?.fragranceFamilies || []} hasPrices={f?.price?.max > 0} /></Suspense>
    </>
  );
}
