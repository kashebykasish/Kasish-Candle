const mongoose = require('mongoose');
const { toSlug } = require('../utils/helpers');

const postSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, unique: true, index: true },
    excerpt: { type: String, default: '', maxlength: 400 },
    content: { type: String, default: '' }, // Markdown (rendered safely on the website)
    coverImage: { url: String, publicId: String, alt: String },
    author: { type: String, default: 'KASHÉ', trim: true, maxlength: 80 },
    tags: { type: [String], default: [], index: true },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    publishedAt: { type: Date, index: true },
    isFeatured: { type: Boolean, default: false },
    isSample: { type: Boolean, default: false }, // placeholder article (npm run samples:blog -- --remove)
    readingMinutes: { type: Number, default: 1 },
    seo: { title: String, description: String },
  },
  { timestamps: true }
);

postSchema.index({ status: 1, publishedAt: -1 });

postSchema.pre('validate', async function () {
  if (!this.slug) {
    const base = toSlug(this.title) || 'post';
    let slug = base;
    let i = 1;
    while (await mongoose.model('Post').exists({ slug, _id: { $ne: this._id } })) slug = `${base}-${++i}`;
    this.slug = slug;
  }
  this.tags = [...new Set((this.tags || []).map((t) => t.trim()).filter(Boolean))].slice(0, 10);
  const words = String(this.content || '').split(/\s+/).filter(Boolean).length;
  this.readingMinutes = Math.max(1, Math.round(words / 200));
  if (this.status === 'published' && !this.publishedAt) this.publishedAt = new Date();
});

module.exports = mongoose.model('Post', postSchema);
