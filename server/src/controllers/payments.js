const { Order } = require('../models/Order');
const { asyncHandler, ApiError, round2 } = require('../utils/helpers');
const payment = require('../services/payment');
const orders = require('../services/orders');
const email = require('../services/email');
const env = require('../config/env');

const canPay = (order, user) => !order.user || String(order.user) === String(user?._id);

/** Creates (or reuses) the Razorpay order for one of our orders and returns what Checkout.js needs. */
exports.createPayment = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.body.orderId);
  if (!order || !canPay(order, req.user)) throw new ApiError(404, 'Order not found');
  if (order.payment.method !== 'razorpay') throw new ApiError(400, 'This order is not an online-payment order');
  if (order.payment.status === 'paid') throw new ApiError(409, 'This order is already paid');
  if (order.status !== 'Pending') throw new ApiError(400, 'This order can no longer be paid');
  if (Date.now() - order.createdAt.getTime() > orders.PAYMENT_WINDOW_MS) throw new ApiError(410, 'The payment window for this order has expired. Please place the order again.');

  if (!order.payment.razorpayOrderId) {
    const g = await payment.createGatewayOrder({ amount: order.pricing.total, receipt: order.orderNumber, notes: { orderId: String(order._id), orderNumber: order.orderNumber } });
    // Only set it if nobody else did meanwhile (double-click safe)
    const updated = await Order.findOneAndUpdate({ _id: order._id, 'payment.razorpayOrderId': { $exists: false } }, { $set: { 'payment.razorpayOrderId': g.id } }, { returnDocument: 'after' });
    order.payment.razorpayOrderId = updated ? g.id : (await Order.findById(order._id)).payment.razorpayOrderId;
  }
  res.json({
    success: true,
    keyId: env.RAZORPAY_KEY_ID, // the key id is public by design; the secret never leaves the server
    orderId: String(order._id),
    razorpayOrderId: order.payment.razorpayOrderId,
    amount: payment.toPaise(order.pricing.total),
    currency: 'INR',
    orderNumber: order.orderNumber,
    prefill: { name: order.shippingAddress.fullName, email: order.shippingAddress.email, contact: order.shippingAddress.phone },
  });
});

/**
 * Called by the browser after Checkout.js reports success. Never trusts the browser:
 * 1) the HMAC signature must be valid, 2) Razorpay must confirm the payment is captured for the exact amount.
 */
exports.verify = asyncHandler(async (req, res) => {
  const { razorpay_order_id: rzpOrderId, razorpay_payment_id: rzpPaymentId, razorpay_signature: sig } = req.body;
  const order = await Order.findOne({ 'payment.razorpayOrderId': rzpOrderId });
  if (!order || !canPay(order, req.user)) throw new ApiError(404, 'Order not found');
  if (!payment.verifyPaymentSignature(rzpOrderId, rzpPaymentId, sig)) throw new ApiError(400, 'Payment verification failed');

  const { order: o, state } = await orders.settleRazorpayPayment(order, rzpPaymentId);
  if (state === 'failed') throw new ApiError(402, 'The payment was not successful. Please try again.');
  res.status(state === 'paid' ? 200 : 202).json({
    success: true,
    state, // "paid" | "processing"
    message: state === 'paid' ? 'Payment confirmed' : 'Your payment is being confirmed by the bank. We will email you once it is complete.',
    order: { _id: o._id, orderNumber: o.orderNumber, status: o.status, payment: { status: o.payment.status } },
  });
});

/** Mounted with express.raw – req.body is a Buffer so the signature is computed over the exact bytes sent. */
exports.webhook = async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  if (!Buffer.isBuffer(req.body) || !payment.verifyWebhookSignature(req.body, signature)) return res.status(400).json({ success: false });
  let event;
  try { event = JSON.parse(req.body.toString('utf8')); } catch { return res.status(400).json({ success: false }); }

  try {
    const pay = event.payload?.payment?.entity;
    const rzpOrderId = pay?.order_id || event.payload?.order?.entity?.id;

    switch (event.event) {
      case 'payment.authorized':
      case 'payment.captured':
      case 'order.paid': {
        const order = rzpOrderId && (await Order.findOne({ 'payment.razorpayOrderId': rzpOrderId }));
        if (order && pay?.id) await orders.settleRazorpayPayment(order, pay.id, pay);
        break;
      }
      case 'payment.failed': {
        const order = rzpOrderId && (await Order.findOne({ 'payment.razorpayOrderId': rzpOrderId }));
        if (order) await orders.markPaymentFailed(order._id, pay?.error_description || 'Payment failed');
        break;
      }
      case 'refund.processed': {
        const refund = event.payload?.refund?.entity;
        const o = refund && (await Order.findOne({ 'payment.razorpayPaymentId': refund.payment_id }));
        if (o) {
          // Payment entity carries the cumulative refunded amount; fall back to this refund alone
          const total = round2((pay?.amount_refunded ?? refund.amount) / 100);
          if (total > (o.payment.refundedAmount || 0)) {
            const added = round2(total - (o.payment.refundedAmount || 0));
            o.payment.refundedAmount = total;
            o.payment.refundId = refund.id;
            o.payment.status = total >= o.pricing.total ? 'refunded' : 'partially_refunded';
            o.statusHistory.push({ status: o.status, note: `Refund ${refund.id} of ₹${added} processed by Razorpay` });
            await o.save();
            email.refunded(o, added);
          }
        }
        break;
      }
      default:
        break;
    }
    res.json({ success: true });
  } catch (e) {
    // 4xx-type problems (mismatch etc.) are recorded on the order; acknowledge so Razorpay stops retrying.
    if (e.status && e.status < 500) return res.json({ success: true, note: e.message });
    console.error('[webhook] processing error', e.message);
    res.status(500).json({ success: false }); // Razorpay retries on non-2xx
  }
};
