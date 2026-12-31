'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export function useQuote(items, couponCode, paymentMethod) {
  const [quote, setQuote] = useState(null);
  const sig = JSON.stringify([items.map((i) => [i.productId, i.variantId, i.quantity]), couponCode, paymentMethod]);
  useEffect(() => {
    if (!items.length) { setQuote(null); return; }
    let live = true;
    api('/cart/quote', { method: 'POST', body: { items: items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })), couponCode, paymentMethod } })
      .then((q) => live && setQuote(q)).catch(() => live && setQuote(null));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return quote;
}

