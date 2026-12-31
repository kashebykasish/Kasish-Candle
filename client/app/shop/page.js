import { Suspense } from 'react';
import { safe } from '@/lib/api';
import ShopView from '@/components/ShopView';
import { PageHero } from '@/components/ui';

export const metadata = { title: 'Shop All', description: 'Shop KASHÉ candles, gift sets, wax melts and home fragrance.', alternates: { canonical: '/shop' } };

export default async function Shop() {
  const [c, f] = await Promise.all([safe('/categories'), safe('/products/facets')]);
  return (
    <>
      <PageHero title="Shop All" subtitle="Candles and home fragrance, thoughtfully crafted." />
      <Suspense><ShopView categories={c?.categories || []} families={f?.fragranceFamilies || []} hasPrices={f?.price?.max > 0} /></Suspense>
    </>
  );
}
