const crypto = require('crypto');
const Razorpay = require('razorpay');
const env = require('../config/env');
const { ApiError } = require('../utils/helpers');

let client;
function getClient() {
  if (!env.has.razorpay) throw new ApiError(503, 'Online payments are not configured on this store yet');
  if (!client) client = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  return client;
}

/** Runs a Razorpay SDK call and turns its plain-object rejections into ApiErrors with a readable message. */
async function rz(fn) {
  const c = getClient();
  try {
    return await fn(c);
  } catch (e) {
    if (e instanceof ApiError) throw e;
    const msg = e?.error?.description || e?.message || 'request failed';
    const err = new ApiError(e?.statusCode === 401 ? 503 : 502, `Razorpay: ${msg}`);
    err.gateway = e?.error;
    throw err;
  }
}

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a), 'utf8');
  const y = Buffer.from(String(b), 'utf8');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** Checkout signature: HMAC_SHA256(order_id|payment_id, key_secret) */
function verifyPaymentSignature(orderId, paymentId, signature) {
  if (!env.has.razorpay) throw new ApiError(503, 'Online payments are not configured on this store yet');
  const expected = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
  return safeEqual(expected, signature);
}

/** Webhook signature: HMAC_SHA256(raw_body, webhook_secret) */
function verifyWebhookSignature(rawBody, signature) {
  if (!env.has.razorpayWebhook || !signature) return false;
  const expected = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest('hex');
  return safeEqual(expected, signature);
}

const toPaise = (rupees) => Math.round(Number(rupees) * 100);

const createGatewayOrder = ({ amount, receipt, notes }) =>
  rz((c) => c.orders.create({ amount: toPaise(amount), currency: 'INR', receipt, notes, payment_capture: 1 }));

const refundPayment = (paymentId, amount, notes) => rz((c) => c.payments.refund(paymentId, { amount: toPaise(amount), notes }));

/** Server-side source of truth for a payment (status, amount, order_id). */
const fetchPayment = (paymentId) => rz((c) => c.payments.fetch(paymentId));

/** Captures an "authorized" payment (needed if auto-capture is off in the Razorpay dashboard). */
const capturePayment = (paymentId, amount) => rz((c) => c.payments.capture(paymentId, toPaise(amount), 'INR'));

/** All payment attempts made against a Razorpay order. */
const fetchOrderPayments = async (razorpayOrderId) => (await rz((c) => c.orders.fetchPayments(razorpayOrderId)))?.items || [];

/** Confirms the API keys work with one read-only call. */
async function checkKeys() {
  await rz((c) => c.orders.all({ count: 1 }));
  return { ok: true, mode: String(env.RAZORPAY_KEY_ID).startsWith('rzp_live_') ? 'live' : 'test' };
}

module.exports = {
  verifyPaymentSignature, verifyWebhookSignature, createGatewayOrder, refundPayment,
  fetchPayment, capturePayment, fetchOrderPayments, checkKeys, toPaise,
};
