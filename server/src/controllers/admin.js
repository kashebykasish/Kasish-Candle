const User = require('../models/User');
const { Order, StoreSettings } = require('../models/Order');
const { Product, Coupon, Review, Newsletter, ContactMessage, InventoryLog } = require('../models/Catalog');
const { asyncHandler, ApiError, escapeRegex } = require('../utils/helpers');
const inventory = require('../services/inventory');
const uploads = require('../services/uploads');
const { recalcRating } = require('./shop');

const REVENUE_MATCH = { 'payment.status': { $in: ['paid', 'partially_refunded'] } };
const revenueExpr = { $subtract: ['$pricing.total', { $ifNull: ['$payment.refundedAmount', 0] }] };

/* ---------------- Dashboard & reports ---------------- */
exports.dashboard = asyncHandler(async (_req, res) => {
  const since = new Date(Date.now() - 30 * 86400000);
  const [revenue, orderCounts, customers, products, lowStock, recent, sales, top] = await Promise.all([
    Order.aggregate([{ $match: REVENUE_MATCH }, { $group: { _id: null, total: { $sum: revenueExpr } } }]),
    Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments(),
    Product.aggregate([
      { $unwind: '$variants' },
      { $match: { 'variants.isActive': true, $expr: { $lte: ['$variants.stock', '$variants.lowStockThreshold'] } } },
      { $project: { name: 1, slug: 1, variant: '$variants.name', variantId: '$variants._id', stock: '$variants.stock' } },
      { $sort: { stock: 1 } }, { $limit: 20 },
    ]),
    Order.find().sort('-createdAt').limit(8).select('orderNumber status pricing.total payment.status shippingAddress.fullName createdAt'),
    Order.aggregate([
      { $match: { ...REVENUE_MATCH, createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } }, revenue: { $sum: revenueExpr }, orders: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([
      { $match: { status: { $nin: ['Cancelled', 'Refunded'] } } }, { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $first: '$items.name' }, units: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
      { $sort: { units: -1 } }, { $limit: 5 },
    ]),
  ]);
  const by = Object.fromEntries(orderCounts.map((o) => [o._id, o.n]));
  res.json({
    success: true,
    stats: {
      revenue: revenue[0]?.total || 0,
      orders: orderCounts.reduce((s, o) => s + o.n, 0),
      customers, products,
      pending: (by.Pending || 0) + (by.Confirmed || 0) + (by.Processing || 0),
      delivered: by.Delivered || 0,
      cancelled: by.Cancelled || 0,
    },
    lowStock, recentOrders: recent, salesChart: sales, topProducts: top,
  });
});

exports.reports = asyncHandler(async (req, res) => {
  const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 30 * 86400000);
  const to = req.query.to ? new Date(req.query.to) : new Date();
  if (isNaN(from) || isNaN(to)) throw new ApiError(400, 'Invalid date range');
  const [byDay, byMethod, coupons] = await Promise.all([
    Order.aggregate([{ $match: { ...REVENUE_MATCH, createdAt: { $gte: from, $lte: to } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } }, revenue: { $sum: revenueExpr }, orders: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Order.aggregate([{ $match: { createdAt: { $gte: from, $lte: to }, status: { $ne: 'Cancelled' } } }, { $group: { _id: '$payment.method', orders: { $sum: 1 }, value: { $sum: '$pricing.total' } } }]),
    Order.aggregate([{ $match: { createdAt: { $gte: from, $lte: to }, couponCode: { $exists: true } } }, { $group: { _id: '$couponCode', uses: { $sum: 1 }, discount: { $sum: '$pricing.discount' } } }]),
  ]);
  res.json({ success: true, from, to, byDay, byMethod, coupons });
});

/* ---------------- Customers ---------------- */
exports.customers = asyncHandler(async (req, res) => {
  const { q, page = 1, limit = 20 } = req.query;
  const filter = { role: 'customer' };
  if (q) { const rx = new RegExp(escapeRegex(q), 'i'); filter.$or = [{ name: rx }, { email: rx }, { phone: rx }]; }
  const p = Math.max(1, +page); const l = Math.min(100, Math.max(1, +limit));
  const [users, total] = await Promise.all([User.find(filter).sort('-createdAt').skip((p - 1) * l).limit(l), User.countDocuments(filter)]);
  const stats = await Order.aggregate([{ $match: { user: { $in: users.map((u) => u._id) } } }, { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: { $cond: [{ $in: ['$payment.status', ['paid', 'partially_refunded']] }, '$pricing.total', 0] } } } }]);
  const m = new Map(stats.map((s) => [String(s._id), s]));
  res.json({ success: true, total, page: p, pages: Math.ceil(total / l), customers: users.map((u) => ({ ...u.toJSON(), orderCount: m.get(String(u._id))?.orders || 0, totalSpent: m.get(String(u._id))?.spent || 0 })) });
});

exports.customer = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: 'customer' });
  if (!user) throw new ApiError(404, 'Customer not found');
  res.json({ success: true, customer: user, orders: await Order.find({ user: user._id }).sort('-createdAt').limit(100) });
});

exports.setCustomerStatus = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: 'customer' }).select('+tokenVersion');
  if (!user) throw new ApiError(404, 'Customer not found');
  user.isActive = req.body.isActive;
  if (!user.isActive) user.tokenVersion = (user.tokenVersion || 0) + 1; // end existing sessions
  await user.save();
  res.json({ success: true, customer: user });
});

/* ---------------- Inventory ---------------- */
exports.inventory = asyncHandler(async (req, res) => {
  const products = await Product.find().select('name slug variants isPublished').sort('name');
  const rows = products.flatMap((p) => p.variants.map((v) => ({ productId: p._id, name: p.name, slug: p.slug, isPublished: p.isPublished, variantId: v._id, variant: v.name, sku: v.sku, stock: v.stock, threshold: v.lowStockThreshold, low: v.stock <= v.lowStockThreshold })));
  const logs = await InventoryLog.find(req.query.productId ? { product: req.query.productId } : {}).sort('-createdAt').limit(50).populate('product', 'name');
  res.json({ success: true, rows, logs });
});

exports.adjustStock = asyncHandler(async (req, res) => {
  const p = await inventory.adjustStock({ productId: req.params.productId, variantId: req.body.variantId, change: req.body.change, note: req.body.note, userId: req.user._id });
  res.json({ success: true, product: p });
});

/* ---------------- Coupons ---------------- */
exports.listCoupons = asyncHandler(async (_req, res) => res.json({ success: true, coupons: await Coupon.find().sort('-createdAt') }));
exports.createCoupon = asyncHandler(async (req, res) => res.status(201).json({ success: true, coupon: await Coupon.create(req.body) }));
exports.updateCoupon = asyncHandler(async (req, res) => {
  const c = await Coupon.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
  if (!c) throw new ApiError(404, 'Coupon not found');
  res.json({ success: true, coupon: c });
});
exports.deleteCoupon = asyncHandler(async (req, res) => {
  if (!(await Coupon.findByIdAndDelete(req.params.id))) throw new ApiError(404, 'Coupon not found');
  res.json({ success: true });
});

/* ---------------- Reviews ---------------- */
exports.listReviews = asyncHandler(async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {};
  res.json({ success: true, reviews: await Review.find(filter).sort('-createdAt').limit(200).populate('user', 'name email').populate('product', 'name slug') });
});
exports.moderateReview = asyncHandler(async (req, res) => {
  const r = await Review.findById(req.params.id);
  if (!r) throw new ApiError(404, 'Review not found');
  r.status = req.body.status;
  if (req.body.isVerifiedPurchase !== undefined) r.isVerifiedPurchase = req.body.isVerifiedPurchase;
  await r.save();
  await recalcRating(r.product);
  res.json({ success: true, review: r });
});
exports.deleteReview = asyncHandler(async (req, res) => {
  const r = await Review.findByIdAndDelete(req.params.id);
  if (r) await recalcRating(r.product);
  res.json({ success: true });
});

/* ---------------- Newsletter & contact ---------------- */
exports.subscribers = asyncHandler(async (_req, res) => res.json({ success: true, subscribers: await Newsletter.find().sort('-createdAt').limit(2000) }));
exports.messages = asyncHandler(async (_req, res) => res.json({ success: true, messages: await ContactMessage.find().sort('-createdAt').limit(200) }));
exports.updateMessage = asyncHandler(async (req, res) => {
  const m = await ContactMessage.findByIdAndUpdate(req.params.id, { status: ['new', 'replied', 'closed'].includes(req.body.status) ? req.body.status : 'new' }, { returnDocument: 'after' });
  res.json({ success: true, message: m });
});

/* ---------------- Settings & content ---------------- */
const EDITABLE = ['brand', 'contact', 'social', 'shipping', 'tax', 'payment', 'currency', 'invoice', 'store', 'announcements', 'banners', 'instagramPosts', 'content'];
const publicSettings = (s) => {
  const o = s.toObject();
  return {
    brand: o.brand, contact: o.contact, social: o.social, currency: o.currency, announcements: o.announcements,
    banners: o.banners.filter((b) => b.isActive), instagramPosts: o.instagramPosts, content: o.content,
    store: o.store,
    shipping: { flatRate: o.shipping.flatRate, freeShippingThreshold: o.shipping.freeShippingThreshold, codEnabled: o.shipping.codEnabled, codFee: o.shipping.codFee, estimatedDelivery: o.shipping.estimatedDelivery },
    tax: { enabled: o.tax.enabled, rate: o.tax.rate, inclusive: o.tax.inclusive },
    payment: { razorpay: o.payment.razorpayEnabled && require('../config/env').has.razorpay, cod: o.shipping.codEnabled },
  };
};
exports.getPublicSettings = asyncHandler(async (_req, res) => res.json({ success: true, settings: publicSettings(await StoreSettings.get()) }));
exports.getSettings = asyncHandler(async (_req, res) => {
  const env = require('../config/env');
  res.json({ success: true, settings: await StoreSettings.get(), integrations: env.has });
});
exports.updateSettings = asyncHandler(async (req, res) => {
  const s = await StoreSettings.get();
  for (const k of EDITABLE) if (req.body[k] !== undefined) s.set(k, req.body[k]);
  if (s.store.checkoutEnabled && s.store.comingSoon) s.store.comingSoon = false;
  await s.save();
  res.json({ success: true, settings: s });
});

/* ---------------- Integration checks ---------------- */
exports.checkIntegrations = asyncHandler(async (_req, res) => {
  const env = require('../config/env');
  const email = require('../services/email');
  const payment = require('../services/payment');
  const smtp = await email.verify();
  let razorpay;
  if (!env.has.razorpay) razorpay = { ok: false, error: 'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are not set' };
  else {
    try { razorpay = await payment.checkKeys(); } catch (e) { razorpay = { ok: false, error: e.message }; }
  }
  res.json({
    success: true,
    smtp: { ...smtp, from: env.EMAIL_FROM, adminNotify: env.ADMIN_NOTIFY_EMAIL || null },
    razorpay: { ...razorpay, webhook: env.has.razorpayWebhook, webhookUrl: '/api/payments/webhook' },
  });
});

exports.sendTestEmail = asyncHandler(async (req, res) => {
  const email = require('../services/email');
  const to = req.body?.to || req.user.email;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new ApiError(400, 'Enter a valid email address');
  const r = await email.sendTest(to);
  if (!r.ok) throw new ApiError(502, `Email not sent: ${r.error}`);
  res.json({ success: true, message: `Test email sent to ${to}. Check the inbox (and spam folder).` });
});

/* ---------------- Uploads ---------------- */
exports.upload = asyncHandler(async (req, res) => {
  if (!req.files?.length) throw new ApiError(400, 'No files uploaded');
  const folder = { categories: 'kashe/categories', content: 'kashe/content', blog: 'kashe/blog' }[req.query.folder] || 'kashe/products';
  const images = await Promise.all(req.files.map((f) => uploads.uploadBuffer(f, folder)));
  res.status(201).json({ success: true, images });
});
exports.deleteUpload = asyncHandler(async (req, res) => {
  await uploads.deleteImage(req.body.publicId);
  res.json({ success: true });
});
