/**
 * Seeds the editable categories and store settings.
 *   npm run seed            -> categories + settings only (safe for production)
 *   npm run seed -- --demo  -> also adds clearly labelled DEMO products (refused in production)
 */
const env = require('../config/env');
const connectDB = require('../config/db');
const { Category, Product } = require('../models/Catalog');
const { StoreSettings } = require('../models/Order');

const CATEGORIES = [
  ['Signature Candles', 'Our everyday scented candles.'],
  ['Decorative Candles', 'Sculptural candles that style a space.'],
  ['Gift Collections', 'Thoughtfully curated sets for gifting.'],
  ['Wax Melts', 'Fragrance for wax warmers.'],
  ['Home Fragrance', 'Scents beyond the candle.'],
];

async function seed({ demo = false } = {}) {
  for (const [i, [name, description]] of CATEGORIES.entries()) {
    const existing = await Category.findOne({ name });
    if (!existing) await Category.create({ name, description, order: i });
  }
  await StoreSettings.get(); // creates defaults (Coming Soon on, checkout off)

  if (demo) {
    if (env.isProd) throw new Error('Demo data is never seeded in production');
    const cat = await Category.findOne({ name: 'Signature Candles' });
    if (!(await Product.exists({ isDemo: true }))) {
      await Product.create({
        name: 'DEMO – Sample Candle', shortDescription: 'Demonstration product. Not for sale.', description: 'Demonstration data for development only.',
        category: cat._id, fragranceFamily: 'Woody', isDemo: true, isPublished: true, badges: ['Demo'],
        images: [{ url: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?w=900', alt: 'Demo candle' }],
        variants: [{ name: 'Demo / 200g', price: 100, stock: 10, sku: 'DEMO-1' }],
      });
    }
  }
}

module.exports = seed;

if (require.main === module) {
  (async () => {
    await connectDB();
    await seed({ demo: process.argv.includes('--demo') });
    console.log('Seed complete');
    process.exit(0);
  })().catch((e) => { console.error(e.message); process.exit(1); });
}
