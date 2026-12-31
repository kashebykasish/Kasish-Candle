const router = require('express').Router();
const { z } = require('zod');
const S = require('../validations/schemas');
const M = require('../middleware');
const auth = require('../controllers/auth');
const catalog = require('../controllers/catalog');
const shop = require('../controllers/shop');
const orders = require('../controllers/orders');
const payments = require('../controllers/payments');
const admin = require('../controllers/admin');
const blog = require('../controllers/blog');
const { asyncHandler } = require('../utils/helpers');
const { validateCoupon, buildLines } = require('../services/pricing');

const { protect, optionalAuth, adminOnly, validate } = M;
const adm = [protect, adminOnly];

// "ip" is the caller's own address as seen by the server (used to verify the TRUST_PROXY setting)
router.get('/health', (req, res) => res.json({ success: true, status: 'ok', ip: req.ip }));

/* Auth */
router.post('/auth/register', M.authLimiter, validate(S.register), auth.register);
router.post('/auth/login', M.authLimiter, validate(S.login), auth.login);
router.post('/auth/logout', auth.logout);
router.post('/auth/forgot-password', M.authLimiter, validate(S.forgot), auth.forgotPassword);
router.post('/auth/reset-password', M.authLimiter, validate(S.reset), auth.resetPassword);
router.get('/auth/verify-email', auth.verifyEmail);
router.post('/auth/resend-verification', M.authLimiter, protect, auth.resendVerification);
router.get('/auth/me', protect, auth.me);
router.put('/auth/profile', protect, validate(S.profile), auth.updateProfile);
router.put('/auth/password', protect, validate(S.changePassword), auth.changePassword);

/* Catalogue */
router.get('/products', optionalAuth, validate(S.productQuery, 'query'), catalog.listProducts);
router.get('/products/facets', catalog.facets);
router.get('/products/id/:id', ...adm, catalog.getProductById);
router.get('/products/:slug', optionalAuth, catalog.getProduct);
router.post('/products', ...adm, validate(S.productBody), catalog.createProduct);
router.put('/products/:id', ...adm, validate(S.productUpdate), catalog.updateProduct);
router.delete('/products/:id', ...adm, catalog.deleteProduct);
router.get('/products/:slug/reviews', shop.listReviews);
router.post('/products/:slug/reviews', protect, validate(S.review), shop.createReview);
router.get('/reviews/featured', shop.featuredReviews);

router.get('/categories', optionalAuth, catalog.listCategories);
router.post('/categories', ...adm, validate(S.category), catalog.createCategory);
router.put('/categories/:id', ...adm, validate(S.category.partial()), catalog.updateCategory);
router.delete('/categories/:id', ...adm, catalog.deleteCategory);

/* Cart / wishlist / addresses */
router.get('/cart', protect, shop.getCart);
router.post('/cart', protect, validate(S.cartItem), shop.addItem);
router.post('/cart/merge', protect, validate(z.object({ items: z.array(S.cartItem).max(30) })), shop.mergeCart);
router.put('/cart/:itemId', protect, validate(S.cartUpdate), shop.updateItem);
router.delete('/cart/:itemId', protect, shop.removeItem);
router.post('/cart/quote', optionalAuth, validate(S.quote), shop.quote);

router.get('/wishlist', protect, shop.getWishlist);
router.post('/wishlist/:productId', protect, shop.addWishlist);
router.delete('/wishlist/:productId', protect, shop.removeWishlist);

router.get('/addresses', protect, shop.listAddresses);
router.post('/addresses', protect, validate(S.address), shop.createAddress);
router.put('/addresses/:id', protect, validate(S.address.partial()), shop.updateAddress);
router.delete('/addresses/:id', protect, shop.deleteAddress);

/* Coupons (customer-facing check) */
router.post('/coupons/apply', optionalAuth, validate(S.couponApply), asyncHandler(async (req, res) => {
  const lines = await buildLines(req.body.items);
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const { coupon, discount } = await validateCoupon(req.body.code, subtotal, req.user?._id);
  res.json({ success: true, code: coupon.code, discount, description: coupon.description });
}));

/* Orders */
router.post('/orders', optionalAuth, validate(S.createOrder), orders.createOrder);
router.post('/orders/track', M.formLimiter, validate(S.trackOrder), orders.trackOrder);
router.get('/orders/my-orders', protect, orders.myOrders);
router.get('/orders/:id', protect, orders.getOrder);
router.post('/orders/:id/cancel', protect, orders.cancelMyOrder);
router.get('/orders/:id/invoice', protect, orders.invoice);

/* Payments (webhook is mounted in app.js with a raw body parser) */
router.post('/payments/create-order', optionalAuth, validate(S.createPayment), payments.createPayment);
router.post('/payments/verify', optionalAuth, validate(S.verifyPayment), payments.verify);

/* Blog */
router.get('/blog', blog.list);
router.get('/blog/:slug', optionalAuth, blog.get);
router.get('/admin/blog', ...adm, blog.adminList);
router.get('/admin/blog/:id', ...adm, blog.adminGet);
router.post('/admin/blog', ...adm, validate(S.post), blog.create);
router.put('/admin/blog/:id', ...adm, validate(S.post.partial()), blog.update);
router.delete('/admin/blog/:id', ...adm, blog.remove);

/* Shipping */
router.get('/shipping/serviceability', orders.serviceability);

/* Public content & forms */
router.get('/settings/public', admin.getPublicSettings);
router.post('/newsletter', M.formLimiter, validate(S.newsletter), shop.subscribe);
router.post('/contact', M.formLimiter, validate(S.contact), shop.contact);

/* Admin */
router.get('/admin/dashboard', ...adm, admin.dashboard);
router.get('/admin/reports', ...adm, admin.reports);
router.get('/admin/customers', ...adm, admin.customers);
router.get('/admin/customers/:id', ...adm, admin.customer);
router.put('/admin/customers/:id/status', ...adm, validate(S.userStatus), admin.setCustomerStatus);
router.get('/admin/inventory', ...adm, admin.inventory);
router.post('/admin/inventory/:productId/adjust', ...adm, validate(S.stockAdjust), admin.adjustStock);

router.get('/admin/orders', ...adm, orders.adminList);
router.get('/admin/orders/:id', ...adm, orders.adminGet);
router.put('/admin/orders/:id/status', ...adm, validate(S.statusUpdate), orders.updateStatus);
router.post('/admin/orders/:id/refund', ...adm, validate(S.refund), orders.refund);
router.post('/admin/orders/:id/shipment', ...adm, orders.createShipment);

router.get('/admin/coupons', ...adm, admin.listCoupons);
router.post('/admin/coupons', ...adm, validate(S.coupon), admin.createCoupon);
router.put('/admin/coupons/:id', ...adm, validate(S.coupon), admin.updateCoupon);
router.delete('/admin/coupons/:id', ...adm, admin.deleteCoupon);

router.get('/admin/reviews', ...adm, admin.listReviews);
router.put('/admin/reviews/:id', ...adm, validate(S.reviewStatus), admin.moderateReview);
router.delete('/admin/reviews/:id', ...adm, admin.deleteReview);

router.get('/admin/newsletter', ...adm, admin.subscribers);
router.get('/admin/messages', ...adm, admin.messages);
router.put('/admin/messages/:id', ...adm, admin.updateMessage);

router.get('/admin/integrations', ...adm, admin.checkIntegrations);
router.post('/admin/integrations/test-email', ...adm, M.formLimiter, admin.sendTestEmail);

router.get('/admin/settings', ...adm, admin.getSettings);
router.put('/admin/settings', ...adm, admin.updateSettings);

router.post('/admin/uploads', ...adm, M.upload.array('images', 8), admin.upload);
router.delete('/admin/uploads', ...adm, admin.deleteUpload);

module.exports = router;
