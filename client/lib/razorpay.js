'use client';
import { api } from './api';

const SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let loading;

export function loadRazorpay() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Not in a browser'));
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SRC;
      s.async = true;
      s.onload = () => resolve(window.Razorpay);
      s.onerror = () => { loading = null; reject(new Error('Could not load the payment window. Check your connection and try again.')); };
      document.body.appendChild(s);
    });
  }
  return loading;
}

/**
 * Opens Razorpay Checkout for one of our orders. Resolves with the server's verification result
 * ({ state: 'paid' | 'processing' }). Rejects with { dismissed: true } if the customer closes the window.
 * Success is decided by the server (signature + Razorpay API check), never by the browser alone.
 */
export async function payForOrder(orderId) {
  const [Razorpay, pay] = await Promise.all([loadRazorpay(), api('/payments/create-order', { method: 'POST', body: { orderId } })]);
  return new Promise((resolve, reject) => {
    let lastError = '';
    const rzp = new Razorpay({
      key: pay.keyId,
      amount: pay.amount,
      currency: pay.currency,
      order_id: pay.razorpayOrderId,
      name: 'KASHÉ',
      description: `Order ${pay.orderNumber}`,
      prefill: pay.prefill,
      notes: { orderNumber: pay.orderNumber },
      theme: { color: '#493323' },
      retry: { enabled: true, max_count: 3 },
      handler: async (r) => {
        try { resolve(await api('/payments/verify', { method: 'POST', body: r })); }
        catch (e) { reject(e); }
      },
      modal: {
        confirm_close: true,
        ondismiss: () => { const e = new Error(lastError || 'Payment was not completed.'); e.dismissed = true; reject(e); },
      },
    });
    rzp.on('payment.failed', (r) => { lastError = r.error?.description || 'Payment failed.'; });
    rzp.open();
  });
}
