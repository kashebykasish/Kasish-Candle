const { Product, Coupon } = require('../models/Catalog');
const { Order } = require('../models/Order');
const { ApiError, round2 } = require('../utils/helpers');

/** Resolves client-sent {productId, variantId, quantity} into trusted price/stock data from the DB. */
async function buildLines(items) {
  const merged = new Map();
  for (const i of items) {
    const k = `${i.productId}:${i.variantId}`;
    merged.set(k, { ...i, quantity: (merged.get(k)?.quantity || 0) + i.quantity });
  }
  const list = [...merged.values()];
  const products = await Product.find({ _id: { $in: list.map((i) => i.productId) }, isPublished: true });
  const byId = new Map(products.map((p) => [String(p._id), p]));
  return list.map((i) => {
    const p = byId.get(String(i.productId));
    const v = p?.variants.id(i.variantId);
    if (!p || !v || !v.isActive) throw new ApiError(400, 'One of the items in your cart is no longer available');
    if (!(v.price > 0)) throw new ApiError(400, `"${p.name}" is not available for purchase yet`);
    if (v.stock < i.quantity) throw new ApiError(409, `Only ${v.stock} of "${p.name}" available`, { productId: String(p._id), available: v.stock });
    return {
      product: p._id, variantId: v._id, name: p.name, variantName: v.name, sku: v.sku,
      image: p.images[0]?.url, price: v.price, quantity: i.quantity, slug: p.slug,
    };
  });
}

async function validateCoupon(code, subtotal, userId) {
  const coupon = await Coupon.findOne({ code: String(code).trim().toUpperCase() });
  if (!coupon || !coupon.isActive) throw new ApiError(400, 'This coupon code is not valid');
  if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new ApiError(400, 'This coupon has expired');
  if (subtotal < coupon.minOrderValue) throw new ApiError(400, `Spend at least ₹${coupon.minOrderValue} to use this coupon`);
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) throw new ApiError(400, 'This coupon has reached its usage limit');
  if (userId && coupon.perUserLimit) {
    const used = await Order.countDocuments({ user: userId, couponId: coupon._id, status: { $nin: ['Cancelled'] } });
    if (used >= coupon.perUserLimit) throw new ApiError(400, 'You have already used this coupon');
  }
  let discount = coupon.type === 'percentage' ? (subtotal * coupon.value) / 100 : coupon.value;
  if (coupon.type === 'percentage' && coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  discount = round2(Math.min(discount, subtotal));
  return { coupon, discount };
}

function computeTotals({ lines, settings, discount = 0, paymentMethod }) {
  const subtotal = round2(lines.reduce((s, l) => s + l.price * l.quantity, 0));
  const s = settings.shipping;
  const afterDiscount = round2(subtotal - discount);
  const freeShip = s.freeShippingThreshold > 0 && afterDiscount >= s.freeShippingThreshold;
  const shipping = freeShip ? 0 : round2(s.flatRate || 0);
  const codFee = paymentMethod === 'cod' ? round2(s.codFee || 0) : 0;
  let tax = 0;
  if (settings.tax.enabled) {
    const rate = settings.tax.rate;
    tax = settings.tax.inclusive ? round2((afterDiscount * rate) / (100 + rate)) : round2((afterDiscount * rate) / 100);
  }
  const total = round2(afterDiscount + shipping + codFee + (settings.tax.enabled && !settings.tax.inclusive ? tax : 0));
  return { subtotal, discount: round2(discount), shipping, codFee, tax, total, currency: settings.currency };
}

module.exports = { buildLines, validateCoupon, computeTotals };
