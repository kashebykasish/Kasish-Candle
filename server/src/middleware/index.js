const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const multer = require('multer');
const { ZodError } = require('zod');
const env = require('../config/env');
const User = require('../models/User');
const { ApiError, asyncHandler } = require('../utils/helpers');

/* ---------- Auth ---------- */
const COOKIE_NAME = 'kashe_token';

function cookieOptions() {
  const cross = env.CROSS_SITE_COOKIES === 'true';
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: cross && env.isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

function signToken(user) {
  return jwt.sign({ sub: String(user._id), tv: user.tokenVersion || 0 }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

function setAuthCookie(res, user) {
  const token = signToken(user);
  res.cookie(COOKIE_NAME, token, cookieOptions());
  return token;
}

async function resolveUser(req) {
  const header = req.headers.authorization;
  const token = req.cookies?.[COOKIE_NAME] || (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    const user = await User.findById(payload.sub).select('+tokenVersion');
    if (!user || !user.isActive || (user.tokenVersion || 0) !== payload.tv) return null;
    return user;
  } catch {
    return null;
  }
}

const protect = asyncHandler(async (req, _res, next) => {
  const user = await resolveUser(req);
  if (!user) throw new ApiError(401, 'Please sign in to continue');
  req.user = user;
  next();
});

const optionalAuth = asyncHandler(async (req, _res, next) => {
  req.user = await resolveUser(req);
  next();
});

const adminOnly = (req, _res, next) => {
  if (!req.user || req.user.role !== 'admin') return next(new ApiError(403, 'Admin access required'));
  next();
};

/* ---------- Validation ---------- */
const validate = (schema, source = 'body') => (req, _res, next) => {
  try {
    const parsed = schema.parse(req[source]);
    if (source === 'query') Object.defineProperty(req, 'query', { value: parsed, configurable: true });
    else req[source] = parsed;
    next();
  } catch (e) {
    next(e);
  }
};

/* ---------- Rate limits ---------- */
const mk = (windowMs, max, message) =>
  rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { success: false, message }, skip: () => env.isTest });
const apiLimiter = mk(15 * 60 * 1000, 600, 'Too many requests. Please try again shortly.');
const authLimiter = mk(15 * 60 * 1000, 20, 'Too many attempts. Please try again in a few minutes.');
const formLimiter = mk(60 * 60 * 1000, 20, 'Too many submissions. Please try again later.');

/* ---------- Origin check (CSRF defence-in-depth for cookie auth) ---------- */
function originCheck(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.path === '/api/payments/webhook' || req.originalUrl.startsWith('/api/payments/webhook')) return next();
  const origin = req.headers.origin;
  if (!origin) return next(); // non-browser clients (no cookies from other sites)
  const allowed = env.CLIENT_URL.split(',').map((s) => s.trim());
  if (allowed.includes(origin)) return next();
  next(new ApiError(403, 'Origin not allowed'));
}

/* ---------- Uploads ---------- */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return cb(null, true);
    cb(new ApiError(400, 'Only JPEG, PNG or WebP images are allowed'));
  },
});

function hasImageSignature(buf) {
  if (!buf || buf.length < 12) return false;
  const jpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const png = buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp = buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP';
  return jpeg || png || webp;
}

/* ---------- Errors ---------- */
const notFound = (req, _res, next) => next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Please check the highlighted fields',
      errors: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }
  if (err.name === 'ValidationError' && err.errors) {
    return res.status(400).json({ success: false, message: Object.values(err.errors)[0].message });
  }
  if (err.name === 'CastError') return res.status(400).json({ success: false, message: 'Invalid identifier' });
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    return res.status(409).json({ success: false, message: `That ${field} already exists` });
  }
  if (err instanceof multer.MulterError) return res.status(400).json({ success: false, message: err.message });
  const status = err.status || 500;
  if (status >= 500 && !env.isTest) console.error(err);
  res.status(status).json({
    success: false,
    message: status >= 500 && env.isProd ? 'Something went wrong. Please try again.' : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}

module.exports = {
  COOKIE_NAME, cookieOptions, setAuthCookie, signToken, protect, optionalAuth, adminOnly,
  validate, apiLimiter, authLimiter, formLimiter, originCheck, upload, hasImageSignature, notFound, errorHandler,
};

