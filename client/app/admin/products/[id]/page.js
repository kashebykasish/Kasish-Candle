'use client';
import Link from 'next/link';
import ProductForm from '@/components/admin/ProductForm';
import { ErrorText, Loading, PageHeader, useLoad } from '@/components/admin/ui';

export default function EditProduct({ params }) {
  const { data, error, loading } = useLoad(`/products/id/${params.id}`);
  return (
    <>
      <Link href="/admin/products" className="text-xs underline">← Products</Link>
      <PageHeader title={data?.product?.name || 'Edit product'} />
      {loading ? <Loading /> : error ? <ErrorText>{error}</ErrorText> : <ProductForm key={data.product._id} product={data.product} />}
    </>
  );
}
