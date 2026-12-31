/**
 * SAMPLE catalogue so the storefront can be previewed before the real collection is ready.
 * Photos are free-to-use images from Unsplash (https://unsplash.com/license). Stock is a placeholder.
 * Prices are 0 = "price not set": shown as "Price coming soon" and cannot be bought until the admin sets a price.
 * Every product is flagged isDemo:true and carries a "Sample" badge.
 *
 *   npm run samples             -> add/refresh sample products, category photos and hero image
 *   npm run samples -- --remove -> delete all sample products and the images this script set
 */
const connectDB = require('../config/db');
const { Category, Product } = require('../models/Catalog');
const { StoreSettings } = require('../models/Order');

const img = (id, alt) => ({ url: `https://images.unsplash.com/photo-${id}?w=1200&q=80&auto=format&fit=crop`, alt });
const SAMPLE_TAG = 'unsplash-sample';

const CATEGORY_IMAGES = {
  'Signature Candles': img('1612293905607-b003de9e54fb', 'Scented candle in an amber glass jar'),
  'Decorative Candles': img('1574357675216-a7ce77356a2a', 'Lit pillar candles'),
  'Gift Collections': img('1760804876257-f073f77f2bcf', 'Candle in an open gift box'),
  'Wax Melts': img('1643716991721-15b3e95660a7', 'Block of wax on a wooden board'),
  'Home Fragrance': img('1771073386860-b13f030bd3c2', 'Reed diffuser by a window'),
};

const sizes = (base, sku) => [
  { name: '150 g', attributes: { size: '150 g' }, price: 0, stock: 20, sku: `${sku}-150` },
  { name: '250 g', attributes: { size: '250 g' }, price: 0, stock: 15, sku: `${sku}-250` },
];

const PRODUCTS = [
  {
    cat: 'Signature Candles', name: 'Amber Glow', family: 'Warm & Amber', best: true, featured: true,
    short: 'Warm amber and soft vanilla in a hand-poured amber glass jar.',
    notes: { top: ['Bergamot'], middle: ['Amber', 'Cinnamon leaf'], base: ['Vanilla', 'Tonka'] },
    images: [img('1612293905607-b003de9e54fb', 'Amber Glow candle being lit'), img('1572726729207-a78d6feb18d7', 'Amber glass candle jars')],
    variants: sizes(1299, 'AMB'),
  },
  {
    cat: 'Signature Candles', name: 'Sandalwood Serenity', family: 'Woody', best: true,
    short: 'Creamy sandalwood with a whisper of cedar for slow evenings.',
    notes: { top: ['Cardamom'], middle: ['Sandalwood'], base: ['Cedarwood', 'Musk'] },
    images: [img('1640095889747-2090ee12fa7d', 'Sandalwood candle on a wooden table'), img('1772915022472-ffc1df2d6051', 'Lit candle in glass')],
    variants: sizes(1399, 'SAN'),
  },
  {
    cat: 'Signature Candles', name: 'Vanilla Cashmere', family: 'Gourmand', best: true,
    short: 'Soft vanilla wrapped in cashmere musk. Comfort in a candle.',
    notes: { top: ['Pear'], middle: ['Vanilla orchid'], base: ['Cashmere musk'] },
    images: [img('1759262151253-375c311347c7', 'Vanilla candle on a marble table'), img('1759262151026-42d27a1876ae', 'Lighting a candle on marble')],
    variants: sizes(1199, 'VAN'),
  },
  {
    cat: 'Signature Candles', name: 'Rose & Oud', family: 'Floral', best: true, featured: true,
    short: 'Velvety rose petals over a deep, smoky oud base.',
    notes: { top: ['Pink pepper'], middle: ['Damask rose'], base: ['Oud', 'Patchouli'] },
    images: [img('1777107857717-af7963c676a2', 'Candles surrounded by red roses')],
    variants: sizes(1599, 'ROS'),
  },
  {
    cat: 'Decorative Candles', name: 'Ivory Pillar Trio', family: 'Unscented',
    short: 'Three ivory pillars in graduated heights to style any table.',
    images: [img('1613068431228-8cb6a1e92573', 'Ivory pillar candles with eucalyptus'), img('1574357675216-a7ce77356a2a', 'Lit pillar candles')],
    variants: [{ name: 'Set of 3', price: 0, stock: 12, sku: 'PIL-IVY-3' }],
  },
  {
    cat: 'Decorative Candles', name: 'Blush Pillar Set', family: 'Unscented', featured: true,
    short: 'Soft blush pillars that bring a gentle warmth to your décor.',
    images: [img('1603005674328-5123ec30fc53', 'Pink pillar candles with green leaves')],
    variants: [{ name: 'Set of 3', attributes: { colour: 'Blush' }, price: 0, stock: 10, sku: 'PIL-BLS-3' }],
  },
  {
    cat: 'Decorative Candles', name: 'Banded Pillar', family: 'Unscented',
    short: 'Minimal white pillars with a refined dark band.',
    images: [img('1763888476830-75c71621c0bc', 'White pillar candles with dark bands'), img('1604478498491-d63d698dfe0b', 'White pillar candle on black')],
    variants: [
      { name: 'Small', attributes: { size: 'Small' }, price: 0, stock: 18, sku: 'PIL-BND-S' },
      { name: 'Large', attributes: { size: 'Large' }, price: 0, stock: 12, sku: 'PIL-BND-L' },
    ],
  },
  {
    cat: 'Gift Collections', name: 'The Signature Gift Box', family: 'Woody', best: true, featured: true,
    short: 'A signature candle presented in an elegant keepsake box.',
    images: [img('1760804876257-f073f77f2bcf', 'White candle in an open gift box'), img('1760804876250-605a3cd49ede', 'Black candle in a gift box')],
    variants: [
      { name: 'Ivory box', attributes: { colour: 'Ivory' }, price: 0, stock: 10, sku: 'GFT-SIG-IV' },
      { name: 'Noir box', attributes: { colour: 'Noir' }, price: 0, stock: 10, sku: 'GFT-SIG-NR' },
    ],
  },
  {
    cat: 'Gift Collections', name: 'Festive Gift Set', family: 'Warm & Amber',
    short: 'A festive candle paired with hand-wrapped gifts for the season.',
    images: [img('1797516949741-6a6f5dd2e9a2', 'Red candle with wrapped gifts'), img('1797516949736-c18df91d2d7b', 'Wrapped gifts and a candle')],
    variants: [{ name: 'Gift set', price: 0, stock: 8, sku: 'GFT-FES' }],
  },
  {
    cat: 'Wax Melts', name: 'Wax Melt Collection', family: 'Fresh',
    short: 'Fragrant wax melts for your warmer. Mix and match your favourites.',
    images: [img('1643716991721-15b3e95660a7', 'Wax block on a wooden board'), img('1636714560735-9f84a7c06d16', 'Candles and a jar of wax')],
    variants: [
      { name: 'Pack of 6', price: 0, stock: 30, sku: 'WXM-6' },
      { name: 'Pack of 12', price: 0, stock: 20, sku: 'WXM-12' },
    ],
  },
  {
    cat: 'Home Fragrance', name: 'Amber Reed Diffuser', family: 'Warm & Amber', best: true,
    short: 'Flame-free fragrance in amber glass with natural reeds.',
    images: [img('1766984702326-1340e8dd38f0', 'Amber glass reed diffuser'), img('1766984702231-e36415fcaeeb', 'Two amber reed diffusers')],
    variants: [{ name: '100 ml', attributes: { size: '100 ml' }, price: 0, stock: 15, sku: 'DIF-AMB-100' }],
  },
  {
    cat: 'Home Fragrance', name: 'Linen Reed Diffuser', family: 'Fresh',
    short: 'Clean, airy linen notes for calm, fresh spaces.',
    images: [img('1750433101188-8284e112d250', 'Reed diffuser on a wooden plate'), img('1750433101196-604c1741a012', 'Reed diffuser casting shadows')],
    variants: [{ name: '100 ml', attributes: { size: '100 ml' }, price: 0, stock: 15, sku: 'DIF-LIN-100' }],
  },
];

const HERO = { title: '', subtitle: '', image: img('1476900164809-ff19b8ae5968', '').url, link: '/shop', isActive: true };
const CARE = 'Trim the wick to 5 mm before every burn.\nOn the first burn, let the wax melt fully to the edges.\nNever leave a burning candle unattended. Keep away from children, pets and draughts.';

async function addSamples() {
  const cats = Object.fromEntries((await Category.find()).map((c) => [c.name, c]));
  for (const [name, image] of Object.entries(CATEGORY_IMAGES)) {
    const c = cats[name];
    if (c && !c.image?.url) { c.image = { ...image, publicId: SAMPLE_TAG }; await c.save(); }
  }
  let n = 0;
  for (const p of PRODUCTS) {
    const category = cats[p.cat];
    if (!category) { console.warn(`Skipping "${p.name}": category "${p.cat}" not found (run npm run seed first)`); continue; }
    const doc = {
      name: p.name, category: category._id, shortDescription: p.short,
      description: `${p.short}\n\nThis is a sample product used to preview the store. Replace it with your real product details from the admin panel.`,
      fragranceFamily: p.family, fragranceNotes: p.notes || {}, careInstructions: CARE,
      images: p.images, variants: p.variants, isPublished: true, isFeatured: !!p.featured, isBestSeller: !!p.best,
      badges: ['Sample'], isDemo: true,
    };
    const existing = await Product.findOne({ name: p.name, isDemo: true });
    if (existing) { existing.set(doc); await existing.save(); } else await Product.create(doc);
    n++;
  }
  const s = await StoreSettings.get();
  if (!s.banners.length) { s.banners = [HERO]; await s.save(); }
  console.log(`Sample catalogue ready: ${n} products`);
}

async function removeSamples() {
  const { deletedCount } = await Product.deleteMany({ isDemo: true });
  await Category.updateMany({ 'image.publicId': SAMPLE_TAG }, { $unset: { image: '' } });
  const s = await StoreSettings.get();
  s.banners = s.banners.filter((b) => b.image !== HERO.image);
  await s.save();
  console.log(`Removed ${deletedCount} sample products and sample images`);
}

(async () => {
  await connectDB();
  await (process.argv.includes('--remove') ? removeSamples() : addSamples());
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
