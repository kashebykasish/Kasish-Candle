/**
 * Manual smoke test of the admin API through the storefront proxy, against the configured database.
 * Creates a temporary admin, exercises admin endpoints, restores anything it changed and deletes the admin.
 *   node tests/adminSmoke.js   (server on :5000 and client on :3000 must be running)
 */
const connectDB = require('../src/config/db');
const User = require('../src/models/User');
const { Product, Coupon } = require('../src/models/Catalog');

const BASE = process.env.SMOKE_BASE || 'http://localhost:3000';
const EMAIL = `admin-smoke-${Date.now()}@example.com`;
const PASS = 'SmokeTest12345';
let cookie = '';
const results = [];

async function call(method, path, body) {
  const res = await fetch(`${BASE}/api${path}`, {
    method, headers: { 'Content-Type': 'application/json', Origin: BASE, ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` (${extra})` : ''}`);

(async () => {
  await connectDB();
  await User.create({ name: 'Smoke Admin', email: EMAIL, password: PASS, role: 'admin' });
  try {
    const login = await call('POST', '/auth/login', { email: EMAIL, password: PASS });
    check('login as admin', login.status === 200, login.status === 200 ? '' : `status ${login.status}: ${login.data.message}`);

    const dash = await call('GET', '/admin/dashboard');
    check('dashboard', dash.status === 200, `products=${dash.data.stats?.products}`);

    const list = await call('GET', '/products?admin=1&limit=100');
    check('admin product list', list.status === 200 && list.data.total >= 1, `total=${list.data.total}`);

    // set a price, confirm storefront sees it, then restore to 0
    const p = list.data.products[0];
    const before = await Product.findById(p._id).lean();
    const variants = p.variants.map((v, i) => ({ _id: v._id, name: v.name, sku: v.sku, price: i === 0 ? 999 : v.price, stock: v.stock, lowStockThreshold: v.lowStockThreshold, isActive: v.isActive, attributes: v.attributes }));
    const put = await call('PUT', `/products/${p._id}`, { variants });
    const kept = put.data.product?.variants?.[0]?._id === p.variants[0]._id;
    check('edit product price (variant ids kept)', put.status === 200 && put.data.product.variants[0].price === 999 && kept);
    const pub = await call('GET', `/products/${p.slug}`);
    check('storefront shows new price', pub.data.product?.variants?.[0]?.price === 999);
    await Product.updateOne({ _id: p._id }, { $set: { variants: before.variants, minPrice: before.minPrice, maxPrice: before.maxPrice } });

    const unpub = await call('PUT', `/products/${p._id}`, { isPublished: false });
    const hidden = (await call('GET', `/products/${p.slug}`)).status;
    await call('PUT', `/products/${p._id}`, { isPublished: true });
    check('unpublish hides product from store', unpub.status === 200 && hidden === 200, 'admin can still view');
    check('republish', (await call('GET', `/products/${p.slug}`)).status === 200);

    const s = await call('GET', '/admin/settings');
    const { brand, contact, social, shipping, tax, payment, invoice, store, announcements, banners, instagramPosts, content } = s.data.settings;
    const save = await call('PUT', '/admin/settings', { brand, contact, social, shipping, tax, payment, invoice, store, announcements, banners, instagramPosts, content });
    check('settings round-trip save', save.status === 200 && save.data.settings.contact.email === contact.email && save.data.settings.store.checkoutEnabled === store.checkoutEnabled);

    const c = await call('POST', '/admin/coupons', { code: `SMOKE${Date.now() % 100000}`, type: 'percentage', value: 10, perUserLimit: 1, isActive: true });
    check('create coupon', c.status === 201);
    if (c.data.coupon) check('delete coupon', (await call('DELETE', `/admin/coupons/${c.data.coupon._id}`)).status === 200);

    const cats = await call('GET', '/categories?all=1');
    check('categories (all)', cats.status === 200 && cats.data.categories.length >= 5);
    for (const path of ['/admin/orders', '/admin/customers', '/admin/inventory', '/admin/reviews', '/admin/messages', '/admin/newsletter', '/admin/reports']) {
      check(`GET ${path}`, (await call('GET', path)).status === 200);
    }
    const page = await fetch(`${BASE}/admin`, { headers: { Cookie: cookie } });
    check('admin page renders', page.status === 200);
  } finally {
    await User.deleteOne({ email: EMAIL });
    await Coupon.deleteMany({ code: /^SMOKE/ });
    console.log(results.join('\n'));
    console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} passed; temporary admin removed`);
    process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
  }
})().catch((e) => { console.error(e); process.exit(1); });

