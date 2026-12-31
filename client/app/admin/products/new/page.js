'use client';
import Link from 'next/link';
import ProductForm from '@/components/admin/ProductForm';
import { PageHeader } from '@/components/admin/ui';

export default function NewProduct() {
  return (
    <>
      <Link href="/admin/products" className="text-xs underline">← Products</Link>
      <PageHeader title="Add product" />
      <ProductForm />
    </>
  );
}
