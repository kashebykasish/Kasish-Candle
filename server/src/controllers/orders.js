const { Order, StoreSettings } = require('../models/Order');
const { Coupon, Cart } = require('../models/Catalog');
const { asyncHandler, ApiError, generateOrderNumber, round2 } = require('../utils/helpers');
const { buildLines, validateCoupon, computeTotals } = require('../services/pricing');
const inventory = require('../services/inventory');
const orders = require('../services/orders');
const payment = require('../services/payment');
const email = require('../services/email');
const shipping = require('../services/shipping');
const { streamInvoice } = require('../services/invoice');
const env = require('../config/env');

const canView = (order, user) => user && (user.role === 'admin' || String(order.user) === String(user._id));

/* ---------------- Customer ---------------- */
exports.createOrder = asyncHandler(async (req, res) => {
  const settings = await StoreSettings.get();
  if (!settings.store.checkoutEnabled) throw new ApiError(403, 'Checkout is not open yet. Please check back soon.');
  const { items, shippingAddress, paymentMethod, couponCode, notes, idempotencyKey } = req.body;

  if (idempotencyKey) {
    const dup = await Order.findOne({ idempotencyKey });
    if (dup) return res.json({ success: true, order: dup, duplicate: true });
  }
  if (paymentMethod === 'cod' && !settings.shipping.codEnabled) throw new ApiError(400, 'Cash on Delivery is not available');
  if (paymentMethod === 'razorpay' && !(settings.payment.razorpayEnabled && env.has.razorpay)) throw new ApiError(503, 'Online payment is not available right now');

  const lines = await buildLines(items);
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  let discount = 0;
  let coupon = null;
  if (couponCode) {
    const r = await validateCoupon(couponCode, subtotal, req.user?._id);
    discount = r.discount;
    coupon = r.coupon;
  }
  const pricing = computeTotals({ lines, settings, discount, paymentMethod });
  if (pricing.total <= 0) throw new ApiError(400, 'Order total must be greater than zero');

  // Atomically claim a coupon use (respects usage limit under concurrency)
  if (coupon) {
    const claimed = await Coupon.findOneAndUpdate(
      { _id: coupon._id, isActive: true, $expr: { $or: [{ $not: ['$usageLimit'] }, { $lt: ['$usedCount', '$usageLimit'] }] } },
      { $inc: { usedCount: 1 } }
    );
    if (!claimed) throw new ApiError(400, 'This coupon has reached its usage limit');
  }

  const isCod = paymentMethod === 'cod';
  const order = new Order({
    orderNumber: generateOrderNumber(),
    user: req.user?._id,
    guestEmail: req.user ? undefined : shippingAddress.email,
    idempotencyKey,
    items: lines.map(({ slug, ...l }) => l),
    shippingAddress,
    pricing,
    couponCode: coupon?.code,
    couponId: coupon?._id,
    status: 'Pending',
    statusHistory: [{ status: 'Pending', note: 'Order placed' }],
    payment: { method: paymentMethod, status: isCod ? 'cod_pending' : 'pending' },
    notes,
  });

  try {
    await inventory.reserveStock(order.items, order._id);
    order.stockReserved = true;
    await order.save();
  } catch (e) {
    if (order.stockReserved) await inventory.restoreStock(order.items, order._id, 'order_cancelled').catch(() => {});
    if (coupon) await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: -1 } });
    if (e.code === 11000 && idempotencyKey) {
      const dup = await Order.findOne({ idempotencyKey });
      if (dup) return res.json({ success: true, order: dup, duplicate: true });
    }
    throw e;
  }

  if (req.user) await Cart.deleteOne({ user: req.user._id });
  if (isCod) {
    email.orderConfirmation(order);
    email.adminNewOrder(order);
  }
  res.status(201).json({ success: true, order });
});

exports.myOrders = asyncHandler(async (req, res) => {
  const list = await Order.find({ user: req.user._id }).sort('-createdAt').limit(100);
  res.json({ success: true, orders: list });
});

exports.getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order || !canView(order, req.user)) throw new ApiError(404, 'Order not found');
  res.json({ success: true, order });
});

/** Guest-friendly tracking: requires order number AND the email used at checkout. */
exports.trackOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ orderNumber: req.body.orderNumber.toUpperCase() });
  const owner = order?.shippingAddress?.email?.toLowerCase();
  if (!order || owner !== req.body.email) throw new ApiError(404, 'We could not find an order with those details');
  res.json({
    success: true,
    order: {
      orderNumber: order.orderNumber, status: order.status, createdAt: order.createdAt, items: order.items, pricing: order.pricing,
      payment: { method: order.payment.method, status: order.payment.status },
      shipment: order.shipment, statusHistory: order.statusHistory.map((s) => ({ status: s.status, at: s.at })),
    },
  });
});

exports.cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order || !canView(order, req.user)) throw new ApiError(404, 'Order not found');
  if (!orders.CUSTOMER_CANCELLABLE.includes(order.status)) throw new ApiError(400, 'This order can no longer be cancelled online. Please contact us.');
  await orders.cancelOrder(order, { reason: req.body?.reason || 'Cancelled by customer', by: req.user._id });
  res.json({ success: true, order });
});

exports.invoice = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order || !canView(order, req.user)) throw new ApiError(404, 'Order not found');
  const settings = await StoreSettings.get();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="KASHE-${order.orderNumber}.pdf"`);
  streamInvoice(order, settings, res);
});

/* ---------------- Admin ---------------- */
exports.adminList = asyncHandler(async (req, res) => {
  const { status, q, page = 1, limit = 20, payment: pay } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (pay) filter['payment.status'] = pay;
  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ orderNumber: rx }, { 'shippingAddress.fullName': rx }, { 'shippingAddress.email': rx }, { 'shippingAddress.phone': rx }];
  }
  const p = Math.max(1, +page);
  const l = Math.min(100, Math.max(1, +limit));
  const [list, total] = await Promise.all([Order.find(filter).sort('-createdAt').skip((p - 1) * l).limit(l).populate('user', 'name email'), Order.countDocuments(filter)]);
  res.json({ success: true, orders: list, total, page: p, pages: Math.ceil(total / l) });
});

exports.adminGet = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email phone');
  if (!order) throw new ApiError(404, 'Order not found');
  res.json({ success: true, order });
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const { status, note, courier, trackingNumber, trackingUrl } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  if (['Cancelled', 'Refunded'].includes(order.status)) throw new ApiError(400, `A ${order.status.toLowerCase()} order cannot be changed`);
  if (status === order.status && !courier && !trackingNumber) return res.json({ success: true, order });

  if (status === 'Cancelled') {
    await orders.cancelOrder(order, { reason: note || 'Cancelled by store', by: req.user._id });
    return res.json({ success: true, order });
  }
  if (order.payment.method === 'razorpay' && order.payment.status !== 'paid' && !['Pending', 'Returned', 'Refunded'].includes(status)) {
    throw new ApiError(400, 'Online payment has not been received for this order');
  }

  if (courier !== undefined) order.shipment.courier = courier;
  if (trackingNumber !== undefined) order.shipment.trackingNumber = trackingNumber;
  if (trackingUrl !== undefined) order.shipment.trackingUrl = trackingUrl;

  const prev = order.status;
  order.status = status;
  order.statusHistory.push({ status, note, by: req.user._id });
  if (status === 'Shipped') order.shipment.shippedAt = new Date();
  if (status === 'Delivered') {
    order.shipment.deliveredAt = new Date();
    if (order.payment.method === 'cod') { order.payment.status = 'paid'; order.payment.paidAt = new Date(); }
  }
  await order.save();
  if (status === 'Delivered' && prev !== 'Delivered') await orders.incrementSold(order);
  if (status === 'Shipped' && prev !== 'Shipped') email.shipped(order);
  if (status === 'Delivered' && prev !== 'Delivered') email.delivered(order);
  res.json({ success: true, order });
});

exports.refund = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  const remaining = round2(order.pricing.total - (order.payment.refundedAmount || 0));
  const amount = round2(req.body.amount ?? remaining);
  if (amount <= 0 || amount > remaining) throw new ApiError(400, `Refund must be between ₹0.01 and ₹${remaining}`);

  if (order.payment.method === 'razorpay') {
    if (order.payment.status !== 'paid' && order.payment.status !== 'partially_refunded') throw new ApiError(400, 'No captured payment to refund');
    const r = await payment.refundPayment(order.payment.razorpayPaymentId, amount, { orderNumber: order.orderNumber });
    order.payment.refundId = r.id;
  } else if (order.payment.status !== 'paid') {
    throw new ApiError(400, 'Cash on Delivery orders can be refunded only after payment is collected');
  }
  order.payment.refundedAmount = round2((order.payment.refundedAmount || 0) + amount);
  order.payment.status = order.payment.refundedAmount >= order.pricing.total ? 'refunded' : 'partially_refunded';
  order.statusHistory.push({ status: order.status, note: `Refund of ₹${amount}${order.payment.method === 'cod' ? ' (processed manually)' : ''}${req.body.note ? ': ' + req.body.note : ''}`, by: req.user._id });
  await order.save();
  email.refunded(order, amount);
  res.json({ success: true, order });
});

exports.createShipment = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  const r = await shipping.createShipment(order);
  order.shipment.shiprocketOrderId = r.shiprocketOrderId;
  await order.save();
  res.json({ success: true, order });
});

exports.serviceability = asyncHandler(async (req, res) => {
  const { pincode } = req.query;
  if (!/^[1-9][0-9]{5}$/.test(String(pincode))) throw new ApiError(400, 'Enter a valid PIN code');
  const pickup = process.env.SHIPROCKET_PICKUP_PINCODE;
  if (!env.has.shiprocket || !pickup) return res.json({ success: true, configured: false });
  res.json({ success: true, configured: true, couriers: await shipping.checkServiceability({ pickupPincode: pickup, deliveryPincode: pincode }) });
});
