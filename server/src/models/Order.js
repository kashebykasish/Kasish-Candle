const mongoose = require('mongoose');
const { Schema } = mongoose;

const STATUSES = [
  'Pending', 'Confirmed', 'Processing', 'Packed', 'Shipped',
  'Out for Delivery', 'Delivered', 'Cancelled', 'Returned', 'Refunded',
];

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', index: true }, // empty for guest checkout
    guestEmail: { type: String, lowercase: true },
    idempotencyKey: { type: String },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        variantId: { type: Schema.Types.ObjectId, required: true },
        name: String,
        variantName: String,
        sku: String,
        image: String,
        price: { type: Number, required: true }, // unit price snapshot
        quantity: { type: Number, required: true, min: 1 },
      },
    ],
    shippingAddress: {
      fullName: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
      line1: { type: String, required: true },
      line2: String,
      landmark: String,
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
      country: { type: String, default: 'India' },
    },
    pricing: {
      subtotal: Number,
      discount: Number,
      shipping: Number,
      tax: Number, // GST component included in total (informational when prices are tax-inclusive)
      codFee: { type: Number, default: 0 },
      total: Number,
      currency: { type: String, default: 'INR' },
    },
    couponCode: String,
    couponId: { type: Schema.Types.ObjectId, ref: 'Coupon' },
    status: { type: String, enum: STATUSES, default: 'Pending', index: true },
    statusHistory: [{ status: String, note: String, at: { type: Date, default: Date.now }, by: { type: Schema.Types.ObjectId, ref: 'User' } }],
    payment: {
      method: { type: String, enum: ['razorpay', 'cod'], required: true },
      status: { type: String, enum: ['pending', 'paid', 'failed', 'refunded', 'partially_refunded', 'cod_pending'], default: 'pending', index: true },
      razorpayOrderId: { type: String, index: true, sparse: true },
      razorpayPaymentId: { type: String, index: true, sparse: true },
      paidAt: Date,
      failureReason: String,
      refundId: String,
      refundedAmount: { type: Number, default: 0 },
    },
    shipment: { courier: String, trackingNumber: String, trackingUrl: String, shiprocketOrderId: String, shippedAt: Date, deliveredAt: Date },
    stockReserved: { type: Boolean, default: false }, // guards against double release / double reserve
    notes: String,
    cancelReason: String,
  },
  { timestamps: true }
);

orderSchema.index({ idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });
orderSchema.index({ createdAt: -1 });

const Order = mongoose.model('Order', orderSchema);
Order.STATUSES = STATUSES;

/* ---------- Store settings (singleton) ---------- */
const settingsSchema = new Schema(
  {
    key: { type: String, default: 'main', unique: true },
    brand: {
      name: { type: String, default: 'KASHÉ' },
      signature: { type: String, default: 'KASHÉ BY KASISH' },
      tagline: { type: String, default: 'THE ART OF SCENT.' },
      description: { type: String, default: 'KASHÉ is a fragrance-inspired lifestyle brand created to bring warmth, elegance and beautiful experiences into everyday spaces.' },
    },
    contact: {
      email: { type: String, default: 'kashebykasish@gmail.com' },
      phone: { type: String, default: '' },
      whatsapp: { type: String, default: '' }, // digits with country code, e.g. 919XXXXXXXXX
      address: { type: String, default: '' },
    },
    social: { instagram: { type: String, default: 'https://www.instagram.com/kashebykasish' }, instagramHandle: { type: String, default: '@kashebykasish' }, facebook: String, pinterest: String, youtube: String },
    shipping: {
      flatRate: { type: Number, default: 0 },
      freeShippingThreshold: { type: Number, default: 0 }, // 0 = disabled
      codEnabled: { type: Boolean, default: false },
      codFee: { type: Number, default: 0 },
      estimatedDelivery: { type: String, default: '' }, // only shown when the admin sets it
    },
    tax: { enabled: { type: Boolean, default: false }, rate: { type: Number, default: 18 }, inclusive: { type: Boolean, default: true }, gstin: String },
    payment: { razorpayEnabled: { type: Boolean, default: true } },
    currency: { type: String, default: 'INR' },
    invoice: { businessName: String, address: String, gstin: String, footerNote: String },
    store: {
      comingSoon: { type: Boolean, default: true },
      checkoutEnabled: { type: Boolean, default: false },
      comingSoonMessage: { type: String, default: 'Our first collection is being finalised. Leave your email and we will let you know when it opens.' },
    },
    announcements: { type: [String], default: ['Welcome to KASHÉ – The Art of Scent.'] },
    banners: [{ title: String, subtitle: String, image: String, link: String, isActive: { type: Boolean, default: true } }],
    instagramPosts: [{ image: String, link: String }],
    content: {
      about: { type: String, default: '' },
      story: { type: String, default: '' },
      faq: [{ question: String, answer: String }],
      policies: {
        shipping: { type: String, default: '' },
        returns: { type: String, default: '' },
        privacy: { type: String, default: '' },
        terms: { type: String, default: '' },
        candleCare: { type: String, default: '' },
      },
    },
  },
  { timestamps: true }
);
const StoreSettings = mongoose.model('StoreSettings', settingsSchema);
StoreSettings.get = async () => StoreSettings.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });

module.exports = { Order, StoreSettings, STATUSES };
