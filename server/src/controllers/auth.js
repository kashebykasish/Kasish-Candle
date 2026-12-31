const User = require('../models/User');
const { asyncHandler, ApiError, randomToken, sha256 } = require('../utils/helpers');
const { setAuthCookie, COOKIE_NAME, cookieOptions } = require('../middleware');
const email = require('../services/email');

const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;

exports.register = asyncHandler(async (req, res) => {
  const { name, email: addr, password, phone } = req.body;
  if (await User.exists({ email: addr })) throw new ApiError(409, 'An account with this email already exists');
  const verifyToken = randomToken();
  const user = await User.create({ name, email: addr, password, phone, role: 'customer', emailVerifyToken: sha256(verifyToken) });
  setAuthCookie(res, user);
  email.welcome(user);
  email.verifyEmail(user, verifyToken);
  email.adminNewCustomer(user);
  res.status(201).json({ success: true, user });
});

exports.login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password +tokenVersion +loginAttempts +lockUntil');
  const fail = () => new ApiError(401, 'Incorrect email or password');
  if (!user) throw fail();
  if (user.lockUntil && user.lockUntil > new Date()) throw new ApiError(429, 'Too many failed attempts. Please try again in a few minutes.');
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated. Please contact support.');
  if (!(await user.comparePassword(req.body.password))) {
    user.loginAttempts = (user.loginAttempts || 0) + 1;
    if (user.loginAttempts >= MAX_ATTEMPTS) { user.lockUntil = new Date(Date.now() + LOCK_MS); user.loginAttempts = 0; }
    await user.save();
    throw fail();
  }
  user.loginAttempts = 0;
  user.lockUntil = undefined;
  user.lastLoginAt = new Date();
  await user.save();
  setAuthCookie(res, user);
  res.json({ success: true, user });
});

exports.logout = asyncHandler(async (_req, res) => {
  res.clearCookie(COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
  res.json({ success: true });
});

exports.me = asyncHandler(async (req, res) => res.json({ success: true, user: req.user }));

exports.forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user && user.isActive) {
    const token = randomToken();
    user.resetPasswordToken = sha256(token);
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    email.resetPassword(user, token);
  }
  // Same response either way so the endpoint cannot be used to discover accounts
  res.json({ success: true, message: 'If an account exists for that email, a reset link has been sent.' });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ resetPasswordToken: sha256(req.body.token), resetPasswordExpires: { $gt: new Date() } }).select('+tokenVersion');
  if (!user) throw new ApiError(400, 'This reset link is invalid or has expired');
  user.password = req.body.password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  res.json({ success: true, message: 'Password updated. Please sign in.' });
});

exports.resendVerification = asyncHandler(async (req, res) => {
  if (req.user.emailVerified) return res.json({ success: true, message: 'Your email is already verified.' });
  const token = randomToken();
  req.user.emailVerifyToken = sha256(token);
  await req.user.save();
  const r = await email.verifyEmail(req.user, token);
  if (!r.sent) throw new ApiError(503, 'We could not send the email right now. Please try again later.');
  res.json({ success: true, message: `Verification email sent to ${req.user.email}.` });
});

exports.verifyEmail = asyncHandler(async (req, res) => {
  const user = await User.findOne({ emailVerifyToken: sha256(String(req.query.token || '')) });
  if (!user) throw new ApiError(400, 'This verification link is invalid');
  user.emailVerified = true;
  user.emailVerifyToken = undefined;
  await user.save();
  res.json({ success: true });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, phone } = req.body;
  if (name) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  await req.user.save();
  res.json({ success: true, user: req.user });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password +tokenVersion');
  if (!(await user.comparePassword(req.body.currentPassword))) throw new ApiError(400, 'Current password is incorrect');
  user.password = req.body.newPassword;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  setAuthCookie(res, user);
  res.json({ success: true });
});
