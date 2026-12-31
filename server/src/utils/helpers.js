const crypto = require('crypto');
const slugify = require('slugify');

class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const toSlug = (s) => slugify(String(s), { lower: true, strict: true, trim: true });

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

const randomToken = () => crypto.randomBytes(32).toString('hex');

function generateOrderNumber() {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `KS${ymd}${crypto.randomInt(0, 1679616).toString(36).toUpperCase().padStart(4, '0')}`;
}

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = { ApiError, asyncHandler, toSlug, round2, sha256, randomToken, generateOrderNumber, escapeRegex, escapeHtml };
