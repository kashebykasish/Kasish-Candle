const env = require('../config/env');
const { escapeHtml: h } = require('../utils/helpers');

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const client = () => env.CLIENT_URL.split(',')[0].trim();

function layout(title, bodyHtml, preheader = '') {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(title)}</title></head>
<body style="margin:0;background:#F4EBDD;font-family:Helvetica,Arial,sans-serif;color:#30251F;">
<span style="display:none;opacity:0;height:0;overflow:hidden">${h(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4EBDD;padding:32px 12px;"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #DCC9AD;">
<tr><td align="center" style="padding:36px 24px 20px;border-bottom:1px solid #DCC9AD;">
<div style="font-family:Georgia,'Times New Roman',serif;font-size:30px;letter-spacing:8px;color:#493323;">KASHÉ</div>
<div style="font-size:10px;letter-spacing:4px;color:#C6A46A;margin-top:6px;">THE ART OF SCENT</div></td></tr>
<tr><td style="padding:36px 40px;font-size:15px;line-height:1.7;">
<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:24px;color:#493323;margin:0 0 18px;">${h(title)}</h1>
${bodyHtml}</td></tr>
<tr><td align="center" style="background:#493323;color:#DCC9AD;padding:24px;font-size:12px;letter-spacing:1px;">
KASHÉ BY KASISH &nbsp;·&nbsp; <a href="${client()}" style="color:#C6A46A;text-decoration:none;">Visit the store</a></td></tr>
</table></td></tr></table></body></html>`;
}

const button = (href, label) =>
  `<p style="margin:28px 0;"><a href="${h(href)}" style="background:#493323;color:#F4EBDD;text-decoration:none;padding:14px 30px;font-size:12px;letter-spacing:3px;display:inline-block;">${h(label)}</a></p>`;

function itemsTable(order) {
  const rows = order.items
    .map((i) => `<tr><td style="padding:10px 0;border-bottom:1px solid #F4EBDD;">${h(i.name)}${i.variantName ? `<br><span style="font-size:12px;color:#7a6a5e;">${h(i.variantName)}</span>` : ''}</td>
<td align="center" style="border-bottom:1px solid #F4EBDD;">× ${i.quantity}</td><td align="right" style="border-bottom:1px solid #F4EBDD;">${inr(i.price * i.quantity)}</td></tr>`)
    .join('');
  const p = order.pricing;
  const line = (l, v) => `<tr><td colspan="2" align="right" style="padding:4px 0;color:#7a6a5e;">${l}</td><td align="right">${v}</td></tr>`;
  return `<table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:12px 0;">${rows}
${line('Subtotal', inr(p.subtotal))}${p.discount ? line('Discount', `− ${inr(p.discount)}`) : ''}${line('Shipping', p.shipping ? inr(p.shipping) : 'Free')}${p.codFee ? line('COD fee', inr(p.codFee)) : ''}
<tr><td colspan="2" align="right" style="padding-top:10px;"><strong>Total</strong></td><td align="right" style="padding-top:10px;"><strong>${inr(p.total)}</strong></td></tr></table>`;
}

const addr = (a) => `${h(a.fullName)}<br>${h(a.line1)}${a.line2 ? ', ' + h(a.line2) : ''}<br>${h(a.city)}, ${h(a.state)} ${h(a.pincode)}<br>${h(a.country)}`;
const trackUrl = (o) => `${client()}/track-order?order=${encodeURIComponent(o.orderNumber)}`;

module.exports = {
  welcome: (u) => ({
    subject: 'Welcome to KASHÉ',
    html: layout(`Welcome, ${u.name.split(' ')[0]}`, `<p>Thank you for creating your KASHÉ account. Fragrance is more than a scent; it is a feeling, a memory and an experience.</p>${button(client() + '/shop', 'EXPLORE KASHÉ')}`),
  }),
  verifyEmail: (u, token) => ({
    subject: 'Verify your KASHÉ account',
    html: layout('Verify your email', `<p>Please confirm your email address to complete your account setup.</p>${button(`${client()}/verify-email?token=${token}`, 'VERIFY EMAIL')}<p style="font-size:12px;color:#7a6a5e;">If you did not create an account, you can ignore this email.</p>`),
  }),
  resetPassword: (u, token) => ({
    subject: 'Reset your KASHÉ password',
    html: layout('Reset your password', `<p>We received a request to reset your password. This link is valid for 30 minutes.</p>${button(`${client()}/reset-password?token=${token}`, 'RESET PASSWORD')}<p style="font-size:12px;color:#7a6a5e;">If you did not request this, you can safely ignore this email.</p>`),
  }),
  orderConfirmation: (o) => ({
    subject: `Order ${o.orderNumber} received – KASHÉ`,
    html: layout('Thank you for your order', `<p>Your order <strong>${h(o.orderNumber)}</strong> has been received${o.payment.method === 'cod' ? ' and will be paid on delivery' : ''}.</p>${itemsTable(o)}<p><strong>Delivering to</strong><br>${addr(o.shippingAddress)}</p>${button(trackUrl(o), 'TRACK ORDER')}`),
  }),
  paymentConfirmation: (o) => ({
    subject: `Payment received for ${o.orderNumber} – KASHÉ`,
    html: layout('Payment confirmed', `<p>We have received your payment of <strong>${inr(o.pricing.total)}</strong> for order <strong>${h(o.orderNumber)}</strong>.</p>${itemsTable(o)}${button(trackUrl(o), 'TRACK ORDER')}`),
  }),
  shipped: (o) => ({
    subject: `Your order ${o.orderNumber} has shipped`,
    html: layout('Your order is on its way', `<p>Order <strong>${h(o.orderNumber)}</strong> has been shipped${o.shipment?.courier ? ` with ${h(o.shipment.courier)}` : ''}.</p>${o.shipment?.trackingNumber ? `<p>Tracking number: <strong>${h(o.shipment.trackingNumber)}</strong></p>` : ''}${button(o.shipment?.trackingUrl || trackUrl(o), 'TRACK SHIPMENT')}`),
  }),
  delivered: (o) => ({
    subject: `Order ${o.orderNumber} delivered`,
    html: layout('Delivered', `<p>Your order <strong>${h(o.orderNumber)}</strong> has been delivered. We hope it brings warmth to your space. We would love to hear your thoughts.</p>${button(client() + '/account/orders', 'VIEW ORDER')}`),
  }),
  cancelled: (o) => ({
    subject: `Order ${o.orderNumber} cancelled`,
    html: layout('Order cancelled', `<p>Your order <strong>${h(o.orderNumber)}</strong> has been cancelled.${o.payment.status === 'refunded' ? ' Your refund has been initiated.' : ''}</p>`),
  }),
  refunded: (o, amount) => ({
    subject: `Refund for order ${o.orderNumber}`,
    html: layout('Refund initiated', `<p>A refund of <strong>${inr(amount)}</strong> has been initiated for order <strong>${h(o.orderNumber)}</strong>. It usually reflects in your account within 5–7 business days, depending on your bank.</p>`),
  }),
  adminNewOrder: (o) => ({
    subject: `New order ${o.orderNumber} – ${inr(o.pricing.total)}`,
    html: layout('New order', `<p>${h(o.shippingAddress.fullName)} placed order <strong>${h(o.orderNumber)}</strong> (${h(o.payment.method.toUpperCase())}, payment ${h(o.payment.status)}).</p>${itemsTable(o)}${button(client() + '/admin/orders/' + o._id, 'OPEN IN ADMIN')}`),
  }),
  adminLowStock: (p, v) => ({
    subject: `Low stock: ${p.name} (${v.name})`,
    html: layout('Low stock alert', `<p><strong>${h(p.name)}</strong> – ${h(v.name)} has <strong>${v.stock}</strong> unit(s) left.</p>${button(client() + '/admin/products', 'MANAGE INVENTORY')}`),
  }),
  testEmail: () => ({
    subject: 'KASHÉ – test email',
    html: layout('Email is working', `<p>This is a test email from your KASHÉ store. If you can read this, order confirmations, password resets and admin alerts will be delivered.</p><p style="font-size:12px;color:#7a6a5e;">Sent ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p>`),
  }),
  adminNewCustomer: (u) => ({ subject: 'New customer registered', html: layout('New customer', `<p>${h(u.name)} (${h(u.email)}) just created an account.</p>`) }),
  adminContact: (m) => ({
    subject: `Contact enquiry: ${m.subject || 'New message'}`,
    html: layout('New enquiry', `<p><strong>${h(m.name)}</strong> (${h(m.email)}${m.phone ? ', ' + h(m.phone) : ''})</p><p style="white-space:pre-wrap">${h(m.message)}</p>`),
  }),
  inr,
};
