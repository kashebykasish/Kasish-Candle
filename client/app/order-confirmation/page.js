import Link from 'next/link';

export const metadata = { title: 'Order received', robots: { index: false } };

export default function Confirmation({ searchParams }) {
  const order = String(searchParams.order || '');
  const email = String(searchParams.email || '');
  const processing = searchParams.payment === 'processing';
  return (
    <div className="container-x max-w-xl py-24 text-center">
      <div className="mx-auto mb-6 h-px w-16 bg-gold" />
      <h1 className="text-4xl">Thank you</h1>
      <p className="mt-4 text-ink/80">Your order <strong>{order}</strong> has been received. A confirmation will be sent to your email.</p>
      {processing && <p className="mt-4 border border-gold/50 bg-white p-4 text-sm text-ink/80">Your bank is still confirming the payment. This usually takes a few minutes. We will email you as soon as it is complete. You do not need to pay again.</p>}
      <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
        <Link href={`/track-order?order=${encodeURIComponent(order)}&email=${encodeURIComponent(email)}`} className="btn-primary">Track order</Link>
        <Link href="/shop" className="btn-outline">Continue shopping</Link>
      </div>
    </div>
  );
}
