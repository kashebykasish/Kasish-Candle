const { Order } = require('../models/Order');
const { Coupon, Product } = require('../models/Catalog');
const { ApiError } = require('../utils/helpers');
const inventory = require('./inventory');
const payment = require('./payment');
const email = require('./email');
const env = require('../config/env');

const CUSTOMER_CANCELLABLE = ['Pending', 'Confirmed', 'Processing'];
const PAYMENT_WINDOW_MS = 30 * 60 * 1000;

/**
 * Idempotent: webhook and client verify can both call this; only the first call transitions the order.
 * Returns { order, changed }.
 */
async function markPaid(orderId, { razorpayPaymentId }) {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, 'payment.status': { $in: ['pending', 'failed'] } },
    {
      $set: { 'payment.status': 'paid', 'payment.razorpayPaymentId': razorpayPaymentId, 'payment.paidAt': new Date() },
      $unset: { 'payment.failureReason': '' },
    },
    { returnDocument: 'after' }
  );
  if (!order) return { order: await Order.findById(orderId), changed: false };

  if (order.status === 'Cancelled' || !order.stockReserved) {
    // Money arrived after we released the stock (e.g. payment window expired). Try to re-reserve.
    try {
      await inventory.reserveStock(order.items, order._id);
      order.stockReserved = true;
      order.status = 'Confirmed';
      order.statusHistory.push({ status: 'Confirmed', note: 'Payment received after expiry; stock re-reserved' });
    } catch {
      order.notes = `${order.notes || ''}\n[ACTION REQUIRED] Payment captured after the order was released and stock is no longer available. Refund the customer.`.trim();
      order.statusHistory.push({ status: order.status, note: 'Payment captured but stock unavailable – refund required' });
    }
  } else if (order.status === 'Pending') {
    order.status = 'Confirmed';
    order.statusHistory.push({ status: 'Confirmed', note: 'Payment received' });
  }
  await order.save();
  email.paymentConfirmation(order);
  email.adminNewOrder(order);
  return { order, changed: true };
}

async function markPaymentFailed(orderId, reason) {
  await Order.updateOne({ _id: orderId, 'payment.status': 'pending' }, { $set: { 'payment.status': 'failed', 'payment.failureReason': reason } });
}

/**
 * Confirms a payment with Razorpay before recording it: it must belong to this order, match the exact amount,
 * and be captured. "authorized" payments are captured here. Returns { order, changed, state }.
 */
async function settleRazorpayPayment(order, paymentId, entity) {
  const p = entity && entity.status && entity.amount != null ? entity : await payment.fetchPayment(paymentId);
  if (p.order_id !== order.payment.razorpayOrderId) throw new ApiError(400, 'Payment does not belong to this order');
  if (p.amount !== payment.toPaise(order.pricing.total) || (p.currency && p.currency !== 'INR')) {
    order.notes = `${order.notes || ''}\n[ACTION REQUIRED] Payment ${p.id} amount ${p.amount / 100} does not match order total ${order.pricing.total}.`.trim();
    await order.save();
    throw new ApiError(400, 'Payment amount does not match the order');
  }
  let status = p.status;
  if (status === 'authorized') status = (await payment.capturePayment(p.id, order.pricing.total)).status;
  if (status === 'captured') return { ...(await markPaid(order._id, { razorpayPaymentId: p.id })), state: 'paid' };
  if (status === 'failed') {
    await markPaymentFailed(order._id, p.error_description || 'Payment failed');
    return { order: await Order.findById(order._id), changed: true, state: 'failed' };
  }
  return { order, changed: false, state: 'processing' }; // e.g. "created" while the bank is still confirming
}

/** Looks for any successful payment on a Razorpay order (used before giving up on an unpaid order). */
async function reconcileWithGateway(order) {
  if (!order.payment.razorpayOrderId) return 'none';
  const attempts = await payment.fetchOrderPayments(order.payment.razorpayOrderId);
  const good = attempts.find((a) => a.status === 'captured') || attempts.find((a) => a.status === 'authorized');
  if (good) return (await settleRazorpayPayment(order, good.id, good)).state;
  return attempts.some((a) => a.status === 'created') ? 'processing' : 'none';
}

async function releaseCoupon(order) {
  if (order.couponId) await Coupon.updateOne({ _id: order.couponId, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
}

/** Cancels an order, restores stock exactly once, and refunds captured online payments. */
async function cancelOrder(order, { reason, by, refund = true }) {
  if (['Cancelled', 'Delivered', 'Refunded', 'Returned'].includes(order.status)) throw new ApiError(400, `A ${order.status.toLowerCase()} order cannot be cancelled`);
  // flip the flag atomically so concurrent cancels cannot restock twice
  const claimed = await Order.findOneAndUpdate({ _id: order._id, status: { $nin: ['Cancelled'] } }, { $set: { status: 'Cancelled', cancelReason: reason } }, { returnDocument: 'after' });
  if (!claimed) throw new ApiError(409, 'Order is already cancelled');
  order.status = 'Cancelled';
  order.cancelReason = reason;

  if (order.stockReserved) {
    await inventory.restoreStock(order.items, order._id, order.payment.status === 'failed' ? 'payment_failed' : 'order_cancelled');
    order.stockReserved = false;
  }
  await releaseCoupon(order);

  let refundNote = '';
  if (refund && order.payment.method === 'razorpay' && order.payment.status === 'paid') {
    try {
      const r = await payment.refundPayment(order.payment.razorpayPaymentId, order.pricing.total, { orderNumber: order.orderNumber });
      order.payment.status = 'refunded';
      order.payment.refundId = r.id;
      order.payment.refundedAmount = order.pricing.total;
      refundNote = ` Refund ${r.id} initiated.`;
    } catch (e) {
      refundNote = ` Automatic refund failed (${e.message}); refund manually from the Razorpay dashboard.`;
    }
  }
  order.statusHistory.push({ status: 'Cancelled', note: `${reason || 'Cancelled'}.${refundNote}`.trim(), by });
  await order.save();
  email.cancelled(order);
  return order;
}

/** Releases stock for online orders left unpaid beyond the payment window. */
async function sweepExpiredOrders() {
  const cutoff = new Date(Date.now() - PAYMENT_WINDOW_MS);
  const stale = await Order.find({ 'payment.method': 'razorpay', 'payment.status': { $in: ['pending', 'failed'] }, status: 'Pending', createdAt: { $lt: cutoff } }).limit(50);
  let n = 0;
  for (const o of stale) {
    try {
      // Never cancel an order the customer may actually have paid for: ask Razorpay first.
      if (o.payment.razorpayOrderId && env.has.razorpay) {
        const state = await reconcileWithGateway(o);
        if (state !== 'none') continue; // paid (now recorded) or still processing
      }
      await cancelOrder(o, { reason: 'Payment not completed in time', refund: false });
      n++;
    } catch (e) {
      // If Razorpay is unreachable we skip this order and retry on the next sweep.
      if (!env.isTest) console.warn(`[sweep] ${o.orderNumber}: ${e.message}`);
    }
  }
  return n;
}

async function incrementSold(order) {
  for (const i of order.items) await Product.updateOne({ _id: i.product }, { $inc: { soldCount: i.quantity } });
}

module.exports = {
  markPaid, markPaymentFailed, settleRazorpayPayment, reconcileWithGateway, cancelOrder, sweepExpiredOrders, incrementSold,
  CUSTOMER_CANCELLABLE, PAYMENT_WINDOW_MS,
};
