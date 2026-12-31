const mongoose = require('mongoose');
const { toSlug } = require('../utils/helpers');

const { Schema } = mongoose;

/* ---------- Category ---------- */
const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, unique: true, index: true },
    description: { type: String, default: '' },
    image: { url: String, publicId: String, alt: String },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
categorySchema.pre('validate', function () {
  if (!this.slug || this.isModified('name')) this.slug = toSlug(this.name);
});

/* ---------- Product ---------- */
const variantSchema = new Schema({
  sku: { type: String, trim: true },
  name: { type: String, required: true, trim: true }, // e.g. "200g / Amber Oud"
  attributes: { size: String, fragrance: String, colour: String },
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, min: 0 }, // original price when discounted
  stock: { type: Number, required: true, min: 0, default: 0 },
  lowStockThreshold: { type: Number, default: 5, min: 0 },
  isActive: { type: Boolean, default: true },
});

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, unique: true, index: true },
    shortDescription: { type: String, default: '', maxlength: 300 },
    description: { type: String, default: '' },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    images: [{ url: { type: String, required: true }, publicId: String, alt: String }],
    fragranceFamily: { type: String, trim: true, index: true }, // Floral, Woody, Fresh, Gourmand...
    fragranceNotes: { top: [String], middle: [String], base: [String] },
    waxType: String,
    netWeight: String,
    burnTime: String, // only fill when verified
    careInstructions: { type: String, default: '' },
    specifications: [{ label: String, value: String }],
    variants: {
      type: [variantSchema],
      validate: [(v) => v.length > 0, 'At least one variant is required'],
    },
    // denormalised for filtering / sorting
    minPrice: { type: Number, index: true },
    maxPrice: Number,
    totalStock: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: false, index: true },
    isFeatured: { type: Boolean, default: false },
    isBestSeller: { type: Boolean, default: false },
    badges: [String],
    soldCount: { type: Number, default: 0, index: true },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    isDemo: { type: Boolean, default: false }, // labelled demonstration data
    seo: { title: String, description: String },
  },
  { timestamps: true }
);
productSchema.index({ name: 'text', shortDescription: 'text', description: 'text', fragranceFamily: 'text' });

productSchema.pre('validate', async function () {
  if (!this.slug || this.isModified('name')) {
    if (!this.slug) {
      const base = toSlug(this.name);
      let slug = base;
      let i = 1;
      while (await mongoose.model('Product').exists({ slug, _id: { $ne: this._id } })) slug = `${base}-${++i}`;
      this.slug = slug;
    }
  }
  const active = this.variants.filter((v) => v.isActive);
  const prices = (active.length ? active : this.variants).map((v) => v.price);
  this.minPrice = prices.length ? Math.min(...prices) : 0;
  this.maxPrice = prices.length ? Math.max(...prices) : 0;
  this.totalStock = active.reduce((s, v) => s + v.stock, 0);
});

/* ---------- Coupon ---------- */
const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: String,
    type: { type: String, enum: ['percentage', 'fixed'], required: true },
    value: { type: Number, required: true, min: 0 },
    maxDiscount: { type: Number, min: 0 }, // cap for percentage coupons
    minOrderValue: { type: Number, default: 0 },
    expiresAt: Date,
    usageLimit: { type: Number, min: 0 }, // total uses; undefined = unlimited
    perUserLimit: { type: Number, default: 1, min: 0 },
    usedCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

/* ---------- Review ---------- */
const reviewSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, maxlength: 120 },
    comment: { type: String, required: true, maxlength: 2000 },
    isVerifiedPurchase: { type: Boolean, default: false },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  },
  { timestamps: true }
);
reviewSchema.index({ product: 1, user: 1 }, { unique: true });

/* ---------- Wishlist ---------- */
const wishlistSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    products: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
  },
  { timestamps: true }
);

/* ---------- Cart ---------- */
const cartSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        variantId: { type: Schema.Types.ObjectId, required: true },
        quantity: { type: Number, required: true, min: 1, max: 20 },
      },
    ],
    couponCode: String,
  },
  { timestamps: true }
);

/* ---------- Address ---------- */
const addressSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, default: 'Home' },
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: String, // apartment / house
    landmark: String,
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true, match: /^[1-9][0-9]{5}$/ },
    country: { type: String, default: 'India' },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

/* ---------- Newsletter / Contact / InventoryLog ---------- */
const newsletterSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    isSubscribed: { type: Boolean, default: true },
    source: String,
  },
  { timestamps: true }
);

const contactSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true },
    phone: String,
    subject: { type: String, maxlength: 150 },
    message: { type: String, required: true, maxlength: 3000 },
    status: { type: String, enum: ['new', 'replied', 'closed'], default: 'new' },
  },
  { timestamps: true }
);

const inventoryLogSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantId: { type: Schema.Types.ObjectId, required: true },
    change: { type: Number, required: true },
    stockAfter: Number,
    reason: {
      type: String,
      enum: ['order_placed', 'order_cancelled', 'payment_failed', 'manual_adjustment', 'restock', 'return', 'initial'],
      required: true,
    },
    order: { type: Schema.Types.ObjectId, ref: 'Order' },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    note: String,
  },
  { timestamps: true }
);

/* ---------- Admin profile ---------- */
const adminSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    permissions: { type: [String], default: ['*'] },
    lastActionAt: Date,
  },
  { timestamps: true }
);

module.exports = {
  Category: mongoose.model('Category', categorySchema),
  Product: mongoose.model('Product', productSchema),
  Coupon: mongoose.model('Coupon', couponSchema),
  Review: mongoose.model('Review', reviewSchema),
  Wishlist: mongoose.model('Wishlist', wishlistSchema),
  Cart: mongoose.model('Cart', cartSchema),
  Address: mongoose.model('Address', addressSchema),
  Newsletter: mongoose.model('Newsletter', newsletterSchema),
  ContactMessage: mongoose.model('ContactMessage', contactSchema),
  InventoryLog: mongoose.model('InventoryLog', inventoryLogSchema),
  Admin: mongoose.model('Admin', adminSchema),
};
