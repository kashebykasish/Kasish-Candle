const { Cart, Wishlist, Address, Review, Product, Newsletter, ContactMessage } = require('../models/Catalog');
const { Order, StoreSettings } = require('../models/Order');
const { asyncHandler, ApiError } = require('../utils/helpers');
const { buildLines, validateCoupon, computeTotals } = require('../services/pricing');
const email = require('../services/email');

/* ---------------- Cart (logged-in users; guests keep cart in the browser) ---------------- */
async function cartView(userId) {
  const cart = (await Cart.findOne({ user: userId })) || { items: [], couponCode: undefined };
  const ids = cart.items.map((i) => i.product);
  const products = await Product.find({ _id: { $in: ids } }).select('name slug images variants isPublished');
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const items = [];
  for (const it of cart.items) {
    const p = byId.get(String(it.product));
    const v = p?.variants.id(it.variantId);
    if (!p || !p.isPublished || !v || !v.isActive) continue;
    items.push({
      _id: it._id, productId: p._id, variantId: v._id, name: p.name, slug: p.slug, variantName: v.name,
      image: p.images[0]?.url, price: v.price, compareAtPrice: v.compareAtPrice, quantity: it.quantity, stock: v.stock,
    });
  }
  return { items, couponCode: cart.couponCode };
}

exports.getCart = asyncHandler(async (req, res) => res.json({ success: true, cart: await cartView(req.user._id) }));

async function addToCart(userId, { productId, variantId, quantity }) {
  const p = await Product.findOne({ _id: productId, isPublished: true });
  const v = p?.variants.id(variantId);
  if (!p || !v || !v.isActive) throw new ApiError(404, 'Product unavailable');
  if (!(v.price > 0)) throw new ApiError(400, 'This product is not available for purchase yet');
  const cart = (await Cart.findOne({ user: userId })) || new Cart({ user: userId, items: [] });
  const existing = cart.items.find((i) => String(i.variantId) === String(variantId));
  const next = Math.min((existing?.quantity || 0) + quantity, 20);
  if (next > v.stock) throw new ApiError(409, v.stock ? `Only ${v.stock} available` : 'Out of stock');
  if (existing) existing.quantity = next;
  else cart.items.push({ product: productId, variantId, quantity: next });
  await cart.save();
}

exports.addItem = asyncHandler(async (req, res) => {
  await addToCart(req.user._id, req.body);
  res.status(201).json({ success: true, cart: await cartView(req.user._id) });
});

exports.mergeCart = asyncHandler(async (req, res) => {
  for (const it of req.body.items || []) {
    try { await addToCart(req.user._id, it); } catch { /* skip unavailable items */ }
  }
  res.json({ success: true, cart: await cartView(req.user._id) });
});

exports.updateItem = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id });
  const item = cart?.items.id(req.params.itemId);
  if (!item) throw new ApiError(404, 'Cart item not found');
  const p = await Product.findById(item.product);
  const v = p?.variants.id(item.variantId);
  if (!v || req.body.quantity > v.stock) throw new ApiError(409, v?.stock ? `Only ${v.stock} available` : 'Out of stock');
  item.quantity = req.body.quantity;
  await cart.save();
  res.json({ success: true, cart: await cartView(req.user._id) });
});

exports.removeItem = asyncHandler(async (req, res) => {
  await Cart.updateOne({ user: req.user._id }, { $pull: { items: { _id: req.params.itemId } } });
  res.json({ success: true, cart: await cartView(req.user._id) });
});

/* ---------------- Quote / coupon (public: used by guest cart + checkout) ---------------- */
exports.quote = asyncHandler(async (req, res) => {
  const settings = await StoreSettings.get();
  const lines = await buildLines(req.body.items);
  let discount = 0;
  let coupon = null;
  let couponError;
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  if (req.body.couponCode) {
    try {
      const r = await validateCoupon(req.body.couponCode, subtotal, req.user?._id);
      discount = r.discount;
      coupon = r.coupon.code;
    } catch (e) { couponError = e.message; }
  }
  const pricing = computeTotals({ lines, settings, discount, paymentMethod: req.body.paymentMethod });
  res.json({ success: true, lines, pricing, coupon, couponError });
});

/* ---------------- Wishlist ---------------- */
exports.getWishlist = asyncHandler(async (req, res) => {
  const w = await Wishlist.findOne({ user: req.user._id }).populate({ path: 'products', match: { isPublished: true } });
  res.json({ success: true, products: w?.products || [] });
});
exports.addWishlist = asyncHandler(async (req, res) => {
  if (!(await Product.exists({ _id: req.params.productId }))) throw new ApiError(404, 'Product not found');
  await Wishlist.updateOne({ user: req.user._id }, { $addToSet: { products: req.params.productId } }, { upsert: true });
  res.json({ success: true });
});
exports.removeWishlist = asyncHandler(async (req, res) => {
  await Wishlist.updateOne({ user: req.user._id }, { $pull: { products: req.params.productId } });
  res.json({ success: true });
});

/* ---------------- Addresses ---------------- */
exports.listAddresses = asyncHandler(async (req, res) => res.json({ success: true, addresses: await Address.find({ user: req.user._id }).sort('-isDefault -createdAt') }));
exports.createAddress = asyncHandler(async (req, res) => {
  if (req.body.isDefault) await Address.updateMany({ user: req.user._id }, { isDefault: false });
  const count = await Address.countDocuments({ user: req.user._id });
  if (count >= 10) throw new ApiError(400, 'You can save up to 10 addresses');
  const a = await Address.create({ ...req.body, user: req.user._id, isDefault: req.body.isDefault || count === 0 });
  res.status(201).json({ success: true, address: a });
});
exports.updateAddress = asyncHandler(async (req, res) => {
  if (req.body.isDefault) await Address.updateMany({ user: req.user._id }, { isDefault: false });
  const a = await Address.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, req.body, { returnDocument: 'after', runValidators: true });
  if (!a) throw new ApiError(404, 'Address not found');
  res.json({ success: true, address: a });
});
exports.deleteAddress = asyncHandler(async (req, res) => {
  const a = await Address.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!a) throw new ApiError(404, 'Address not found');
  res.json({ success: true });
});

/* ---------------- Reviews ---------------- */
async function recalcRating(productId) {
  const [agg] = await Review.aggregate([
    { $match: { product: productId, status: 'approved' } },
    { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } },
  ]);
  await Product.updateOne({ _id: productId }, { ratingAvg: agg ? Math.round(agg.avg * 10) / 10 : 0, ratingCount: agg?.n || 0 });
}
exports.recalcRating = recalcRating;

exports.listReviews = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug }).select('_id');
  if (!product) throw new ApiError(404, 'Product not found');
  const reviews = await Review.find({ product: product._id, status: 'approved' }).sort('-createdAt').limit(50).populate('user', 'name');
  res.json({ success: true, reviews: reviews.map((r) => ({ _id: r._id, rating: r.rating, title: r.title, comment: r.comment, isVerifiedPurchase: r.isVerifiedPurchase, createdAt: r.createdAt, name: r.user?.name?.split(' ')[0] || 'Customer' })) });
});

exports.createReview = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug }).select('_id');
  if (!product) throw new ApiError(404, 'Product not found');
  const order = await Order.findOne({ user: req.user._id, 'items.product': product._id, status: 'Delivered' }).select('_id');
  const review = await Review.create({ ...req.body, product: product._id, user: req.user._id, order: order?._id, isVerifiedPurchase: !!order, status: 'pending' });
  res.status(201).json({ success: true, review, message: 'Thank you. Your review will appear once approved.' });
});

/** Homepage reviews: approved + verified purchase only */
exports.featuredReviews = asyncHandler(async (_req, res) => {
  const reviews = await Review.find({ status: 'approved', isVerifiedPurchase: true }).sort('-createdAt').limit(6).populate('user', 'name').populate('product', 'name slug');
  res.json({ success: true, reviews: reviews.map((r) => ({ _id: r._id, rating: r.rating, comment: r.comment, name: r.user?.name?.split(' ')[0] || 'Customer', product: r.product })) });
});

/* ---------------- Newsletter & contact ---------------- */
exports.subscribe = asyncHandler(async (req, res) => {
  await Newsletter.updateOne({ email: req.body.email }, { $set: { isSubscribed: true }, $setOnInsert: { source: 'website' } }, { upsert: true });
  res.status(201).json({ success: true, message: 'Thank you for subscribing.' });
});
exports.contact = asyncHandler(async (req, res) => {
  const m = await ContactMessage.create(req.body);
  email.adminContact(m);
  res.status(201).json({ success: true, message: 'Thank you. We will get back to you soon.' });
});
