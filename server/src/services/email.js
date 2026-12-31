const nodemailer = require('nodemailer');
const env = require('../config/env');
const T = require('../emails/templates');

let transporter;
function getTransport() {
  if (!env.has.smtp) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
  }
  return transporter;
}

/**
 * Sends an email. Never throws: a failed email must not fail an order.
 * When SMTP is not configured the email is NOT sent and a warning is logged.
 */
async function send(to, { subject, html }) {
  if (!to) return { sent: false, reason: 'no recipient' };
  if (!env.emailEnabled) {
    if (!env.isTest) console.log(`[email] paused (EMAIL_ENABLED=false) – "${subject}" to ${to} was not sent`);
    return { sent: false, reason: 'email-paused' };
  }
  const t = getTransport();
  if (!t) {
    if (!env.isTest) console.warn(`[email] SMTP not configured – email "${subject}" to ${to} was NOT sent`);
    return { sent: false, reason: 'smtp-not-configured' };
  }
  try {
    await t.sendMail({ from: env.EMAIL_FROM, to, subject, html });
    return { sent: true };
  } catch (e) {
    console.error('[email] send failed:', e.message);
    return { sent: false, reason: e.message };
  }
}

/** Logs in to the SMTP server without sending anything. Returns { ok, error? }. */
async function verify() {
  if (!env.emailEnabled) return { ok: false, paused: true, error: 'Email sending is paused (EMAIL_ENABLED=false in the server settings).' };
  const t = getTransport();
  if (!t) return { ok: false, error: 'SMTP is not configured (SMTP_HOST, SMTP_USER and SMTP_PASS are required)' };
  try {
    await t.verify();
    return { ok: true };
  } catch (e) {
    const hint = /Invalid login|BadCredentials|535/i.test(e.message)
      ? 'Gmail rejected the login. Use a 16-character App Password (not your normal password) and make sure 2-Step Verification is on.'
      : e.message;
    return { ok: false, error: hint };
  }
}

/** Sends a real email and reports the outcome (unlike send(), surfaces the error). */
async function sendTest(to) {
  if (!env.emailEnabled) return { ok: false, error: 'email sending is paused (EMAIL_ENABLED=false)' };
  const t = getTransport();
  if (!t) return { ok: false, error: 'SMTP is not configured' };
  try {
    const info = await t.sendMail({ from: env.EMAIL_FROM, to, ...T.testEmail() });
    return { ok: true, messageId: info.messageId };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

const toAdmin = (tpl) => send(env.ADMIN_NOTIFY_EMAIL, tpl);
const orderEmail = (o) => o.shippingAddress?.email || o.guestEmail;

module.exports = {
  send,
  verify,
  sendTest,
  welcome: (u) => send(u.email, T.welcome(u)),
  verifyEmail: (u, token) => send(u.email, T.verifyEmail(u, token)),
  resetPassword: (u, token) => send(u.email, T.resetPassword(u, token)),
  orderConfirmation: (o) => send(orderEmail(o), T.orderConfirmation(o)),
  paymentConfirmation: (o) => send(orderEmail(o), T.paymentConfirmation(o)),
  shipped: (o) => send(orderEmail(o), T.shipped(o)),
  delivered: (o) => send(orderEmail(o), T.delivered(o)),
  cancelled: (o) => send(orderEmail(o), T.cancelled(o)),
  refunded: (o, amt) => send(orderEmail(o), T.refunded(o, amt)),
  adminNewOrder: (o) => toAdmin(T.adminNewOrder(o)),
  adminLowStock: (p, v) => toAdmin(T.adminLowStock(p, v)),
  adminNewCustomer: (u) => toAdmin(T.adminNewCustomer(u)),
  adminContact: (m) => toAdmin(T.adminContact(m)),
};
