const { Product, Category } = require('../models/Catalog');
const { asyncHandler, ApiError, escapeRegex } = require('../utils/helpers');
const { deleteImage } = require('../services/uploads');

/* ---------------- Products ---------------- */
exports.listProducts = asyncHandler(async (req, res) => {
  const q = req.query;
  const isAdmin = req.user?.role === 'admin' && req.query.admin === '1';
  const filter = isAdmin ? {} : { isPublished: true };

  if (q.category) {
    const slugs = q.category.split(',');
    const cats = await Category.find({ slug: { $in: slugs } }).select('_id');
    filter.category = { $in: cats.map((c) => c._id) };
  }
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    filter.$or = [{ name: rx }, { shortDescription: rx }, { fragranceFamily: rx }];
  }
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    filter.minPrice = {};
    if (q.minPrice !== undefined) filter.minPrice.$gte = q.minPrice;
    if (q.maxPrice !== undefined) filter.minPrice.$lte = q.maxPrice;
  }
  if (q.fragrance) filter.fragranceFamily = { $in: q.fragrance.split(',').map((f) => new RegExp(`^${escapeRegex(f)}$`, 'i')) };
  if (q.availability === 'in-stock') filter.totalStock = { $gt: 0 };
  if (q.availability === 'out-of-stock') filter.totalStock = { $lte: 0 };
  if (q.featured === 'true') filter.isFeatured = true;
  if (q.bestSeller === 'true') filter.isBestSeller = true;

  const sort = { newest: { createdAt: -1 }, 'price-asc': { minPrice: 1 }, 'price-desc': { minPrice: -1 }, popularity: { soldCount: -1, ratingCount: -1 } }[q.sort];
  const [products, total] = await Promise.all([
    Product.find(filter).populate('category', 'name slug').sort(sort).skip((q.page - 1) * q.limit).limit(q.limit),
    Product.countDocuments(filter),
  ]);
  res.json({ success: true, products, total, page: q.page, pages: Math.ceil(total / q.limit) });
});

exports.facets = asyncHandler(async (_req, res) => {
  const [families, price] = await Promise.all([
    Product.distinct('fragranceFamily', { isPublished: true, fragranceFamily: { $nin: [null, ''] } }),
    Product.aggregate([{ $match: { isPublished: true } }, { $group: { _id: null, min: { $min: '$minPrice' }, max: { $max: '$maxPrice' } } }]),
  ]);
  res.json({ success: true, fragranceFamilies: families.sort(), price: price[0] ? { min: price[0].min, max: price[0].max } : { min: 0, max: 0 } });
});

exports.getProduct = asyncHandler(async (req, res) => {
  const filter = { slug: req.params.slug };
  if (req.user?.role !== 'admin') filter.isPublished = true;
  const product = await Product.findOne(filter).populate('category', 'name slug');
  if (!product) throw new ApiError(404, 'Product not found');
  const related = await Product.find({ category: product.category._id, _id: { $ne: product._id }, isPublished: true }).limit(4).populate('category', 'name slug');
  res.json({ success: true, product, related });
});

exports.getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).populate('category', 'name slug');
  if (!product) throw new ApiError(404, 'Product not found');
  res.json({ success: true, product });
});

exports.createProduct = asyncHandler(async (req, res) => {
  if (!(await Category.exists({ _id: req.body.category }))) throw new ApiError(400, 'Category does not exist');
  const product = await Product.create(req.body);
  res.status(201).json({ success: true, product });
});

exports.updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  const { variants, ...rest } = req.body;
  product.set(rest);
  if (variants) {
    // keep subdocument ids stable so carts/orders keep resolving
    const existing = new Map(product.variants.map((v) => [String(v._id), v]));
    product.variants = variants.map((v) => (v._id && existing.has(String(v._id)) ? { ...existing.get(String(v._id)).toObject(), ...v } : v));
  }
  await product.save();
  res.json({ success: true, product });
});

exports.deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  await Promise.all(product.images.map((i) => deleteImage(i.publicId)));
  res.json({ success: true });
});

/* ---------------- Categories ---------------- */
exports.listCategories = asyncHandler(async (req, res) => {
  const all = req.user?.role === 'admin' && req.query.all === '1';
  const categories = await Category.find(all ? {} : { isActive: true }).sort('order name').lean();
  const counts = await Product.aggregate([{ $match: { isPublished: true } }, { $group: { _id: '$category', n: { $sum: 1 } } }]);
  const map = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json({ success: true, categories: categories.map((c) => ({ ...c, productCount: map.get(String(c._id)) || 0 })) });
});

exports.createCategory = asyncHandler(async (req, res) => res.status(201).json({ success: true, category: await Category.create(req.body) }));

exports.updateCategory = asyncHandler(async (req, res) => {
  const c = await Category.findById(req.params.id);
  if (!c) throw new ApiError(404, 'Category not found');
  c.set(req.body);
  await c.save();
  res.json({ success: true, category: c });
});

exports.deleteCategory = asyncHandler(async (req, res) => {
  if (await Product.exists({ category: req.params.id })) throw new ApiError(409, 'Move or delete the products in this category first');
  const c = await Category.findByIdAndDelete(req.params.id);
  if (!c) throw new ApiError(404, 'Category not found');
  await deleteImage(c.image?.publicId);
  res.json({ success: true });
});
