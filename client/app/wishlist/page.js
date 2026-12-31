'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useStore } from '@/context/Providers';
import ProductCard from '@/components/ProductCard';
import { EmptyState, PageHero, ProductSkeletons } from '@/components/ui';

export default function Wishlist() {
  const { user, ready, wishlist } = useStore();
  const [products, setProducts] = useState(null);
  useEffect(() => { if (user) api('/wishlist').then((d) => setProducts(d.products)).catch(() => setProducts([])); }, [user, wishlist.length]);
  return (
    <>
      <PageHero title="Wishlist" />
      <div className="container-x py-12">
        {!ready ? <ProductSkeletons n={4} /> : !user ? <EmptyState title="Sign in to see your wishlist" cta={['Sign in', '/login?next=/wishlist']} />
          : products === null ? <ProductSkeletons n={4} /> : products.length === 0 ? <EmptyState title="Nothing saved yet" text="Tap the heart on any product to save it here." cta={['Explore the shop', '/shop']} />
          : <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">{products.map((p) => <ProductCard key={p._id} product={p} />)}</div>}
      </div>
    </>
  );
}
