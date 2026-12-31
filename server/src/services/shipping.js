/**
 * Shiprocket integration (https://apidocs.shiprocket.in). Requires SHIPROCKET_EMAIL / SHIPROCKET_PASSWORD
 * (API user created in Shiprocket > Settings > API). Without them every call fails with a clear 503
 * and the admin enters courier/tracking details manually.
 */
const env = require('../config/env');
const { ApiError } = require('../utils/helpers');

const BASE = 'https://apiv2.shiprocket.in/v1/external';
let cached = { token: null, exp: 0 };

async function call(path, { method = 'GET', body, auth = true } = {}) {
  if (!env.has.shiprocket) throw new ApiError(503, 'Shiprocket is not configured. Add courier details manually.');
  const headers = { 'Content-Type': 'application/json' };
  if (auth) headers.Authorization = `Bearer ${await token()}`;
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(502, `Shiprocket error: ${data.message || res.status}`);
  return data;
}

async function token() {
  if (cached.token && cached.exp > Date.now()) return cached.token;
  const data = await call('/auth/login', { method: 'POST', auth: false, body: { email: env.SHIPROCKET_EMAIL, password: env.SHIPROCKET_PASSWORD } });
  cached = { token: data.token, exp: Date.now() + 9 * 24 * 60 * 60 * 1000 }; // tokens last 10 days
  return cached.token;
}

async function checkServiceability({ pickupPincode, deliveryPincode, weightKg = 0.5, cod = false }) {
  const q = new URLSearchParams({ pickup_postcode: pickupPincode, delivery_postcode: deliveryPincode, weight: weightKg, cod: cod ? 1 : 0 });
  const data = await call(`/courier/serviceability/?${q}`);
  const couriers = data?.data?.available_courier_companies || [];
  return couriers.map((c) => ({ courier: c.courier_name, rate: c.rate, etd: c.etd, cod: !!c.cod }));
}

async function createShipment(order) {
  const a = order.shippingAddress;
  const data = await call('/orders/create/adhoc', {
    method: 'POST',
    body: {
      order_id: order.orderNumber,
      order_date: new Date(order.createdAt).toISOString().slice(0, 16).replace('T', ' '),
      pickup_location: env.SHIPROCKET_PICKUP_LOCATION,
      billing_customer_name: a.fullName, billing_last_name: '', billing_address: a.line1, billing_address_2: a.line2 || '',
      billing_city: a.city, billing_pincode: a.pincode, billing_state: a.state, billing_country: a.country,
      billing_email: a.email, billing_phone: a.phone, shipping_is_billing: true,
      order_items: order.items.map((i) => ({ name: i.name, sku: i.sku || String(i.variantId), units: i.quantity, selling_price: i.price })),
      payment_method: order.payment.method === 'cod' ? 'COD' : 'Prepaid',
      sub_total: order.pricing.total,
      // Package dimensions/weight must be set to real values before going live.
      length: 10, breadth: 10, height: 10, weight: 0.5,
    },
  });
  return { shiprocketOrderId: String(data.order_id), shipmentId: data.shipment_id };
}

module.exports = { checkServiceability, createShipment };
