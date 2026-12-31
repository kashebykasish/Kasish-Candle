const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const phone = z.string().trim().regex(/^(\+91[\s-]?)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');
const pincode = z.string().trim().regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit PIN code');
const password = z.string().min(8, 'Password must be at least 8 characters').max(128)
  .regex(/[A-Za-z]/, 'Password needs a letter').regex(/\d/, 'Password needs a number');
const email = z.string().trim().toLowerCase().email('Enter a valid email');

const address = z.object({
  fullName: z.string().trim().min(2).max(100),
  email,
  phone,
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional().or(z.literal('')),
  landmark: z.string().trim().max(200).optional().or(z.literal('')),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pincode,
  country: z.string().trim().default('India'),
});

const savedAddress = address.omit({ email: true }).extend({ label: z.string().max(40).optional(), isDefault: z.boolean().optional() });

const variantInput = z.object({
  _id: objectId.optional(),
  sku: z.string().trim().max(60).optional(),
  name: z.string().trim().min(1).max(120),
  attributes: z.object({ size: z.string().optional(), fragrance: z.string().optional(), colour: z.string().optional() }).optional(),
  price: z.coerce.number().min(0),
  compareAtPrice: z.coerce.number().min(0).optional().nullable(),
  stock: z.coerce.number().int().min(0),
  lowStockThreshold: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const productBody = z.object({
  name: z.string().trim().min(2).max(160),
  shortDescription: z.string().max(300).optional(),
  description: z.string().max(10000).optional(),
  category: objectId,
  images: z.array(z.object({ url: z.string().url(), publicId: z.string().optional(), alt: z.string().optional() })).max(12).optional(),
  fragranceFamily: z.string().trim().max(60).optional(),
  fragranceNotes: z.object({ top: z.array(z.string()).optional(), middle: z.array(z.string()).optional(), base: z.array(z.string()).optional() }).optional(),
  waxType: z.string().max(100).optional(),
  netWeight: z.string().max(60).optional(),
  burnTime: z.string().max(60).optional(),
  careInstructions: z.string().max(3000).optional(),
  specifications: z.array(z.object({ label: z.string(), value: z.string() })).optional(),
  variants: z.array(variantInput).min(1),
  isPublished: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isBestSeller: z.boolean().optional(),
  badges: z.array(z.string().max(30)).max(4).optional(),
  seo: z.object({ title: z.string().max(70).optional(), description: z.string().max(170).optional() }).optional(),
});

module.exports = {
  objectId,
  register: z.object({ name: z.string().trim().min(2).max(100), email, password, phone: phone.optional() }),
  login: z.object({ email, password: z.string().min(1) }),
  forgot: z.object({ email }),
  reset: z.object({ token: z.string().min(20), password }),
  changePassword: z.object({ currentPassword: z.string().min(1), newPassword: password }),
  profile: z.object({ name: z.string().trim().min(2).max(100).optional(), phone: phone.optional().or(z.literal('')) }),
  address: savedAddress,
  productBody,
  productUpdate: productBody.partial(),
  category: z.object({
    name: z.string().trim().min(2).max(80),
    description: z.string().max(500).optional(),
    image: z.object({ url: z.string().url(), publicId: z.string().optional(), alt: z.string().optional() }).optional().nullable(),
    order: z.coerce.number().int().optional(),
    isActive: z.boolean().optional(),
  }),
  productQuery: z.object({
    category: z.string().optional(),
    q: z.string().max(100).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    fragrance: z.string().optional(),
    availability: z.enum(['in-stock', 'out-of-stock']).optional(),
    sort: z.enum(['newest', 'price-asc', 'price-desc', 'popularity']).default('newest'),
    featured: z.enum(['true', 'false']).optional(),
    bestSeller: z.enum(['true', 'false']).optional(),
    admin: z.enum(['1']).optional(), // admin list: include unpublished (honoured only for admins)
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(12),
  }),
  cartItem: z.object({ productId: objectId, variantId: objectId, quantity: z.coerce.number().int().min(1).max(20) }),
  cartUpdate: z.object({ quantity: z.coerce.number().int().min(1).max(20) }),
  couponApply: z.object({
    code: z.string().trim().min(2).max(40),
    items: z.array(z.object({ productId: objectId, variantId: objectId, quantity: z.coerce.number().int().min(1).max(20) })).min(1),
  }),
  quote: z.object({
    items: z.array(z.object({ productId: objectId, variantId: objectId, quantity: z.coerce.number().int().min(1).max(20) })).min(1).max(30),
    couponCode: z.string().trim().max(40).optional().or(z.literal('')),
    paymentMethod: z.enum(['razorpay', 'cod']).optional(),
    pincode: pincode.optional(),
  }),
  createOrder: z.object({
    items: z.array(z.object({ productId: objectId, variantId: objectId, quantity: z.coerce.number().int().min(1).max(20) })).min(1).max(30),
    shippingAddress: address,
    paymentMethod: z.enum(['razorpay', 'cod']),
    couponCode: z.string().trim().max(40).optional().or(z.literal('')),
    notes: z.string().max(500).optional(),
    idempotencyKey: z.string().min(8).max(80).optional(),
  }),
  verifyPayment: z.object({
    razorpay_order_id: z.string().min(5),
    razorpay_payment_id: z.string().min(5),
    razorpay_signature: z.string().min(10),
  }),
  createPayment: z.object({ orderId: objectId }),
  trackOrder: z.object({ orderNumber: z.string().trim().min(5).max(30), email }),
  statusUpdate: z.object({
    status: z.enum(['Pending', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled', 'Returned', 'Refunded']),
    note: z.string().max(300).optional(),
    courier: z.string().max(80).optional(),
    trackingNumber: z.string().max(80).optional(),
    trackingUrl: z.string().url().optional().or(z.literal('')),
  }),
  refund: z.object({ amount: z.coerce.number().positive().optional(), note: z.string().max(300).optional() }),
  coupon: z.object({
    code: z.string().trim().min(3).max(30),
    description: z.string().max(200).optional(),
    type: z.enum(['percentage', 'fixed']),
    value: z.coerce.number().positive(),
    maxDiscount: z.coerce.number().min(0).optional().nullable(),
    minOrderValue: z.coerce.number().min(0).optional(),
    expiresAt: z.coerce.date().optional().nullable(),
    usageLimit: z.coerce.number().int().min(0).optional().nullable(),
    perUserLimit: z.coerce.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  }).refine((c) => c.type !== 'percentage' || c.value <= 100, { message: 'Percentage cannot exceed 100', path: ['value'] }),
  review: z.object({ rating: z.coerce.number().int().min(1).max(5), title: z.string().max(120).optional(), comment: z.string().trim().min(5).max(2000) }),
  reviewStatus: z.object({ status: z.enum(['approved', 'rejected', 'pending']), isVerifiedPurchase: z.boolean().optional() }),
  newsletter: z.object({ email }),
  contact: z.object({
    name: z.string().trim().min(2).max(100), email, phone: phone.optional().or(z.literal('')),
    subject: z.string().max(150).optional(), message: z.string().trim().min(10).max(3000),
  }),
  post: z.object({
    title: z.string().trim().min(3).max(160),
    slug: z.string().trim().max(120).optional(),
    excerpt: z.string().max(400).optional(),
    content: z.string().max(100000).optional(),
    coverImage: z.object({ url: z.string().url(), publicId: z.string().optional(), alt: z.string().max(200).optional() }).nullable().optional(),
    author: z.string().trim().max(80).optional(),
    tags: z.array(z.string().trim().max(40)).max(10).optional(),
    status: z.enum(['draft', 'published']).optional(),
    publishedAt: z.coerce.date().nullable().optional(),
    isFeatured: z.boolean().optional(),
    seo: z.object({ title: z.string().max(70).optional(), description: z.string().max(170).optional() }).optional(),
  }),
  stockAdjust: z.object({ variantId: objectId, change: z.coerce.number().int(), note: z.string().max(200).optional() }),
  userStatus: z.object({ isActive: z.boolean() }),
};
