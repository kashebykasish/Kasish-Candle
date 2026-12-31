const Post = require('../models/Post');
const { asyncHandler, ApiError, escapeRegex, toSlug } = require('../utils/helpers');
const { deleteImage } = require('../services/uploads');

const LIST_FIELDS = 'title slug excerpt coverImage author tags publishedAt readingMinutes isFeatured';
const live = () => ({ status: 'published', publishedAt: { $lte: new Date() } });

/* ---------------- Public ---------------- */
exports.list = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(30, Math.max(1, parseInt(req.query.limit, 10) || 9));
  const filter = live();
  if (req.query.tag) filter.tags = String(req.query.tag);
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q).slice(0, 80)), 'i');
    filter.$or = [{ title: rx }, { excerpt: rx }, { tags: rx }];
  }
  const [posts, total, tags] = await Promise.all([
    Post.find(filter).select(LIST_FIELDS).sort({ isFeatured: -1, publishedAt: -1 }).skip((page - 1) * limit).limit(limit),
    Post.countDocuments(filter),
    Post.distinct('tags', live()),
  ]);
  res.json({ success: true, posts, total, page, pages: Math.ceil(total / limit), tags: tags.sort() });
});

exports.get = asyncHandler(async (req, res) => {
  const isAdmin = req.user?.role === 'admin';
  const post = await Post.findOne({ slug: req.params.slug, ...(isAdmin ? {} : live()) });
  if (!post) throw new ApiError(404, 'Article not found');
  const related = await Post.find({ ...live(), _id: { $ne: post._id }, ...(post.tags.length ? { tags: { $in: post.tags } } : {}) })
    .select(LIST_FIELDS).sort({ publishedAt: -1 }).limit(3);
  res.json({ success: true, post, related, preview: post.status !== 'published' });
});

/* ---------------- Admin ---------------- */
exports.adminList = asyncHandler(async (req, res) => {
  const filter = {};
  if (['draft', 'published'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.q) filter.title = new RegExp(escapeRegex(String(req.query.q)), 'i');
  const posts = await Post.find(filter).select(`${LIST_FIELDS} status updatedAt isSample`).sort({ updatedAt: -1 }).limit(200);
  res.json({ success: true, posts });
});

exports.adminGet = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) throw new ApiError(404, 'Article not found');
  res.json({ success: true, post });
});

function apply(post, body) {
  const { slug, ...rest } = body;
  post.set(rest);
  if (slug !== undefined) post.slug = toSlug(slug) || undefined; // empty -> regenerated from the title
  if (body.status === 'draft' && body.publishedAt === undefined && post.isModified('status')) post.publishedAt = undefined;
}

exports.create = asyncHandler(async (req, res) => {
  const post = new Post();
  apply(post, req.body);
  await post.save();
  res.status(201).json({ success: true, post });
});

exports.update = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) throw new ApiError(404, 'Article not found');
  apply(post, req.body);
  await post.save();
  res.json({ success: true, post });
});

exports.remove = asyncHandler(async (req, res) => {
  const post = await Post.findByIdAndDelete(req.params.id);
  if (!post) throw new ApiError(404, 'Article not found');
  await deleteImage(post.coverImage?.publicId);
  res.json({ success: true });
});
