import Link from 'next/link';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="container-x py-32 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-4 text-5xl">This page has drifted away</h1>
      <p className="mx-auto mt-4 max-w-md text-ink/70">The page you are looking for does not exist or has moved.</p>
      <Link href="/shop" className="btn-primary mt-10">Back to the shop</Link>
    </div>
  );
}
