process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-0123456789';
process.env.RAZORPAY_KEY_ID = 'rzp_test_key';
process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test';
process.env.CLIENT_URL = 'http://localhost:3000';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod, app, agent, admin;

// Razorpay API stand-in: tests never call the real gateway
const gateway = { payments: {}, orderPayments: {}, captured: [] };
const paymentSvc = require('../src/services/payment');
paymentSvc.fetchPayment = async (id) => {
  if (!gateway.payments[id]) throw Object.assign(new Error('not found'), { status: 404 });
  return gateway.payments[id];
};
paymentSvc.capturePayment = async (id) => { gateway.captured.push(id); gateway.payments[id].status = 'captured'; return gateway.payments[id]; };
paymentSvc.fetchOrderPayments = async (rzpOrderId) => gateway.orderPayments[rzpOrderId] || [];
paymentSvc.refundPayment = async (id, amount) => ({ id: `rfnd_${id}`, amount: Math.round(amount * 100) });
let User, Product, Category, Coupon, InventoryLog, Order, StoreSettings;

const addr = { fullName: 'Asha Rao', email: 'asha@example.com', phone: '9876543210', line1: '12 MG Road', city: 'Pune', state: 'Maharashtra', pincode: '411001', country: 'India' };

before(async () => {
  // TEST_MONGODB_URI lets the suite run against a real cluster when the in-memory server cannot start.
  // Safety: the database name must end in "_test"; it is emptied before and after the run.
  const external = process.env.TEST_MONGODB_URI;
  if (external) {
    const dbName = new URL(external.replace(/^mongodb(\+srv)?:/, 'http:')).pathname.slice(1);
    if (!dbName.endsWith('_test')) throw new Error(`Refusing to run tests on database "${dbName}" (name must end with _test)`);
    await mongoose.connect(external);
    await clearDb();
  } else {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }
  app = require('../src/app');
  User = require('../src/models/User');
  ({ Product, Category, Coupon, InventoryLog } = require('../src/models/Catalog'));
  ({ Order, StoreSettings } = require('../src/models/Order'));
  await Promise.all(Object.values(mongoose.models).map((m) => m.init())); // unique indexes must exist before tests
  await require('../src/seed/seed')();
  await User.create({ name: 'Admin', email: 'admin@kashe.test', password: 'AdminPass123', role: 'admin' });
  admin = request.agent(app);
  await admin.post('/api/auth/login').send({ email: 'admin@kashe.test', password: 'AdminPass123' }).expect(200);
});

async function clearDb() {
  for (const c of await mongoose.connection.db.collections()) await c.deleteMany({});
}

after(async () => {
  if (mongod) await mongod.stop();
  else await clearDb();
  await mongoose.disconnect();
});

test('registration validates input and hides password', async () => {
  await request(app).post('/api/auth/register').send({ name: 'A', email: 'bad', password: '123' }).expect(400);
  const res = await request(app).post('/api/auth/register').send({ name: 'Asha Rao', email: 'asha@example.com', password: 'Secret1234' }).expect(201);
  assert.equal(res.body.user.password, undefined);
  assert.equal(res.body.user.role, 'customer');
  await request(app).post('/api/auth/register').send({ name: 'Asha Rao', email: 'asha@example.com', password: 'Secret1234' }).expect(409);
});

test('cannot self-register as admin', async () => {
  const res = await request(app).post('/api/auth/register').send({ name: 'Eve', email: 'eve@example.com', password: 'Secret1234', role: 'admin' }).expect(201);
  assert.equal(res.body.user.role, 'customer');
});

test('login, me, logout', async () => {
  agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: 'asha@example.com', password: 'wrong-pass1' }).expect(401);
  await agent.post('/api/auth/login').send({ email: 'asha@example.com', password: 'Secret1234' }).expect(200);
  const me = await agent.get('/api/auth/me').expect(200);
  assert.equal(me.body.user.email, 'asha@example.com');
  await agent.post('/api/auth/logout').expect(200);
  await agent.get('/api/auth/me').expect(401);
  await agent.post('/api/auth/login').send({ email: 'asha@example.com', password: 'Secret1234' }).expect(200);
});

test('admin routes reject anonymous and customer users', async () => {
  await request(app).get('/api/admin/dashboard').expect(401);
  await agent.get('/api/admin/dashboard').expect(403);
  await agent.post('/api/products').send({}).expect(403);
  await admin.get('/api/admin/dashboard').expect(200);
});

let product, variantId;
test('admin creates product; storefront hides unpublished', async () => {
  const cat = await Category.findOne({ name: 'Signature Candles' });
  const res = await admin.post('/api/products').send({
    name: 'Test Candle', category: String(cat._id), isPublished: false, fragranceFamily: 'Woody',
    variants: [{ name: '200g', price: 500, compareAtPrice: 650, stock: 3, sku: 'T-1' }],
  }).expect(201);
  product = res.body.product;
  variantId = product.variants[0]._id;
  assert.equal(product.slug, 'test-candle');
  const list = await request(app).get('/api/products').expect(200);
  assert.equal(list.body.total, 0);
  await request(app).get('/api/products/test-candle').expect(404);
  await admin.put(`/api/products/${product._id}`).send({ isPublished: true }).expect(200);
  const list2 = await request(app).get('/api/products?q=candle&sort=price-asc&minPrice=100&maxPrice=900&availability=in-stock').expect(200);
  assert.equal(list2.body.total, 1);
});

const order = (extra = {}) => ({ items: [{ productId: product._id, variantId, quantity: 1 }], shippingAddress: addr, paymentMethod: 'cod', ...extra });

test('checkout is blocked while disabled, COD blocked until enabled', async () => {
  await request(app).post('/api/orders').send(order()).expect(403);
  await admin.put('/api/admin/settings').send({ store: { checkoutEnabled: true, comingSoon: false }, shipping: { flatRate: 60, freeShippingThreshold: 2000, codEnabled: false } }).expect(200);
  await request(app).post('/api/orders').send(order()).expect(400);
  await admin.put('/api/admin/settings').send({ shipping: { flatRate: 60, freeShippingThreshold: 2000, codEnabled: true, codFee: 0 } }).expect(200);
});

test('server computes prices; client cannot tamper', async () => {
  const res = await request(app).post('/api/orders').send({ ...order(), price: 1, total: 1 }).expect(201);
  assert.equal(res.body.order.pricing.subtotal, 500);
  assert.equal(res.body.order.pricing.shipping, 60);
  assert.equal(res.body.order.pricing.total, 560);
  assert.equal((await Product.findById(product._id)).variants[0].stock, 2);
});

test('idempotency key prevents duplicate orders', async () => {
  const key = 'idem-key-12345';
  const a = await request(app).post('/api/orders').send(order({ idempotencyKey: key })).expect(201);
  const b = await request(app).post('/api/orders').send(order({ idempotencyKey: key })).expect(200);
  assert.equal(a.body.order._id, b.body.order._id);
  assert.equal((await Product.findById(product._id)).variants[0].stock, 1);
  await request(app).post(`/api/admin/orders/${a.body.order._id}/status`).expect(404);
  await admin.put(`/api/admin/orders/${a.body.order._id}/status`).send({ status: 'Cancelled', note: 'test' }).expect(200);
  assert.equal((await Product.findById(product._id)).variants[0].stock, 2);
});

test('concurrent orders never oversell', async () => {
  await Product.updateOne({ _id: product._id }, { 'variants.0.stock': 3, totalStock: 3 });
  const results = await Promise.all(Array.from({ length: 8 }, () => request(app).post('/api/orders').send(order())));
  const ok = results.filter((r) => r.status === 201).length;
  const conflict = results.filter((r) => r.status === 409).length;
  assert.equal(ok, 3);
  assert.equal(conflict, 5);
  assert.equal((await Product.findById(product._id)).variants[0].stock, 0);
  await request(app).post('/api/orders').send(order()).expect(409);
  assert.ok((await InventoryLog.countDocuments({ reason: 'order_placed' })) >= 3);
});

test('cancel restores stock exactly once', async () => {
  const o = (await Order.findOne({ status: 'Pending' }));
  await admin.put(`/api/admin/orders/${o._id}/status`).send({ status: 'Cancelled' }).expect(200);
  await admin.put(`/api/admin/orders/${o._id}/status`).send({ status: 'Cancelled' }).expect(400);
  assert.equal((await Product.findById(product._id)).variants[0].stock, 1);
});

test('coupons: validation, limits and discount', async () => {
  await admin.post('/api/admin/coupons').send({ code: 'WELCOME10', type: 'percentage', value: 10, minOrderValue: 400, usageLimit: 1, perUserLimit: 1 }).expect(201);
  await request(app).post('/api/admin/coupons').send({}).expect(401);
  const r = await request(app).post('/api/coupons/apply').send({ code: 'welcome10', items: [{ productId: product._id, variantId, quantity: 1 }] }).expect(200);
  assert.equal(r.body.discount, 50);
  const o = await request(app).post('/api/orders').send(order({ couponCode: 'WELCOME10' })).expect(201);
  assert.equal(o.body.order.pricing.discount, 50);
  assert.equal(o.body.order.pricing.total, 510);
  await Product.updateOne({ _id: product._id }, { 'variants.0.stock': 5, totalStock: 5 }); // so the next check reaches the coupon logic
  await request(app).post('/api/coupons/apply').send({ code: 'WELCOME10', items: [{ productId: product._id, variantId, quantity: 1 }] }).expect(400);
  await Product.updateOne({ _id: product._id }, { 'variants.0.stock': 5 });
});

test('razorpay: signature verification, tampering, webhook', async () => {
  await Product.updateOne({ _id: product._id }, { 'variants.0.stock': 5, totalStock: 5 });
  const created = await request(app).post('/api/orders').send(order({ paymentMethod: 'razorpay' })).expect(201);
  const id = created.body.order._id;
  assert.equal(created.body.order.payment.status, 'pending');
  // Simulate gateway order creation (network call is not made in tests)
  await Order.updateOne({ _id: id }, { 'payment.razorpayOrderId': 'order_TEST123456' });

  const bad = await request(app).post('/api/payments/verify').send({ razorpay_order_id: 'order_TEST123456', razorpay_payment_id: 'pay_TEST123456', razorpay_signature: 'f'.repeat(64) }).expect(400);
  assert.match(bad.body.message, /verification failed/i);
  assert.equal((await Order.findById(id)).payment.status, 'pending');

  const sig = crypto.createHmac('sha256', 'rzp_test_secret').update('order_TEST123456|pay_TEST123456').digest('hex');
  const total = (await Order.findById(id)).pricing.total;

  // Valid signature but Razorpay reports a different amount -> rejected, not marked paid
  gateway.payments.pay_TEST123456 = { id: 'pay_TEST123456', order_id: 'order_TEST123456', amount: 100, currency: 'INR', status: 'captured' };
  await request(app).post('/api/payments/verify').send({ razorpay_order_id: 'order_TEST123456', razorpay_payment_id: 'pay_TEST123456', razorpay_signature: sig }).expect(400);
  assert.equal((await Order.findById(id)).payment.status, 'pending');

  // Authorized (not yet captured) payment of the right amount -> server captures it, then marks paid
  gateway.payments.pay_TEST123456 = { id: 'pay_TEST123456', order_id: 'order_TEST123456', amount: Math.round(total * 100), currency: 'INR', status: 'authorized' };
  await request(app).post('/api/payments/verify').send({ razorpay_order_id: 'order_TEST123456', razorpay_payment_id: 'pay_TEST123456', razorpay_signature: sig }).expect(200);
  assert.deepEqual(gateway.captured, ['pay_TEST123456']);
  let o = await Order.findById(id);
  assert.equal(o.payment.status, 'paid');
  assert.equal(o.status, 'Confirmed');
  // replay is idempotent
  await request(app).post('/api/payments/verify').send({ razorpay_order_id: 'order_TEST123456', razorpay_payment_id: 'pay_TEST123456', razorpay_signature: sig }).expect(200);

  // webhook: bad signature rejected, good one accepted
  const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_TEST123456', order_id: 'order_TEST123456' } } } });
  await request(app).post('/api/payments/webhook').set('Content-Type', 'application/json').set('x-razorpay-signature', 'nope').send(body).expect(400);
  const wsig = crypto.createHmac('sha256', 'whsec_test').update(body).digest('hex');
  await request(app).post('/api/payments/webhook').set('Content-Type', 'application/json').set('x-razorpay-signature', wsig).send(body).expect(200);
});

test('webhook marks payment failed and sweeper releases stock', async () => {
  const before = (await Product.findById(product._id)).variants[0].stock;
  const created = await request(app).post('/api/orders').send(order({ paymentMethod: 'razorpay' })).expect(201);
  await Order.updateOne({ _id: created.body.order._id }, { 'payment.razorpayOrderId': 'order_FAIL123456' });
  const body = JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: { id: 'pay_F1234567', order_id: 'order_FAIL123456', error_description: 'Card declined' } } } });
  const wsig = crypto.createHmac('sha256', 'whsec_test').update(body).digest('hex');
  await request(app).post('/api/payments/webhook').set('Content-Type', 'application/json').set('x-razorpay-signature', wsig).send(body).expect(200);
  assert.equal((await Order.findById(created.body.order._id)).payment.status, 'failed');
  await Order.collection.updateOne({ _id: new mongoose.Types.ObjectId(created.body.order._id) }, { $set: { createdAt: new Date(Date.now() - 3600 * 1000) } }); // createdAt is immutable via Mongoose
  gateway.orderPayments.order_FAIL123456 = [{ id: 'pay_F1234567', status: 'failed' }];
  const n = await require('../src/services/orders').sweepExpiredOrders();
  assert.equal(n, 1);
  assert.equal((await Product.findById(product._id)).variants[0].stock, before);
});

test('sweeper never cancels an order Razorpay shows as paid', async () => {
  const created = await request(app).post('/api/orders').send(order({ paymentMethod: 'razorpay' })).expect(201);
  const id = created.body.order._id;
  await Order.collection.updateOne({ _id: new mongoose.Types.ObjectId(id) }, { $set: { 'payment.razorpayOrderId': 'order_LATE123456', createdAt: new Date(Date.now() - 3600 * 1000) } });
  const total = (await Order.findById(id)).pricing.total;
  // Customer paid, but the browser closed before /verify and the webhook never arrived
  gateway.orderPayments.order_LATE123456 = [{ id: 'pay_LATE123456', order_id: 'order_LATE123456', amount: Math.round(total * 100), currency: 'INR', status: 'captured' }];
  const n = await require('../src/services/orders').sweepExpiredOrders();
  assert.equal(n, 0);
  const o = await Order.findById(id);
  assert.equal(o.payment.status, 'paid');
  assert.equal(o.status, 'Confirmed');
});

test('order tracking requires matching email; owner-only order access', async () => {
  const o = await Order.findOne({ 'payment.method': 'cod' });
  await request(app).post('/api/orders/track').send({ orderNumber: o.orderNumber, email: 'someone@else.com' }).expect(404);
  const ok = await request(app).post('/api/orders/track').send({ orderNumber: o.orderNumber, email: addr.email }).expect(200);
  assert.equal(ok.body.order.orderNumber, o.orderNumber);
  assert.equal(ok.body.order.shippingAddress, undefined);
  await agent.get(`/api/orders/${o._id}`).expect(404); // guest order, not owned by this customer
  await admin.get(`/api/admin/orders/${o._id}`).expect(200);
  const inv = await admin.get(`/api/orders/${o._id}/invoice`).expect(200);
  assert.match(inv.headers['content-type'], /pdf/);
});

test('customer cart, wishlist, addresses', async () => {
  await Product.updateOne({ _id: product._id }, { 'variants.0.stock': 5 });
  const c = await agent.post('/api/cart').send({ productId: product._id, variantId, quantity: 2 }).expect(201);
  assert.equal(c.body.cart.items[0].quantity, 2);
  await agent.put(`/api/cart/${c.body.cart.items[0]._id}`).send({ quantity: 99 }).expect(400);
  await agent.put(`/api/cart/${c.body.cart.items[0]._id}`).send({ quantity: 4 }).expect(200);
  await agent.put(`/api/cart/${c.body.cart.items[0]._id}`).send({ quantity: 9 }).expect(409);
  await agent.delete(`/api/cart/${c.body.cart.items[0]._id}`).expect(200);
  await agent.post(`/api/wishlist/${product._id}`).expect(200);
  assert.equal((await agent.get('/api/wishlist')).body.products.length, 1);
  await agent.post('/api/addresses').send({ fullName: 'Asha', phone: '9876543210', line1: 'x street', city: 'Pune', state: 'MH', pincode: '411001' }).expect(201);
  await agent.post('/api/addresses').send({ fullName: 'Asha', phone: '123', line1: 'x street', city: 'Pune', state: 'MH', pincode: '411001' }).expect(400);
});

test('reviews require approval; only approved shown; stats update', async () => {
  const r = await agent.post(`/api/products/${product.slug}/reviews`).send({ rating: 5, comment: 'Lovely warm scent' }).expect(201);
  assert.equal((await request(app).get(`/api/products/${product.slug}/reviews`)).body.reviews.length, 0);
  await admin.put(`/api/admin/reviews/${r.body.review._id}`).send({ status: 'approved' }).expect(200);
  assert.equal((await request(app).get(`/api/products/${product.slug}/reviews`)).body.reviews.length, 1);
  assert.equal((await Product.findById(product._id)).ratingCount, 1);
});

test('NoSQL operator injection is neutralised', async () => {
  await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } }).expect(400);
});

test('dashboard aggregates and 404 handling', async () => {
  const d = await admin.get('/api/admin/dashboard').expect(200);
  assert.equal(d.body.stats.products, 1);
  assert.ok(d.body.stats.orders > 0);
  await request(app).get('/api/nope').expect(404);
});
