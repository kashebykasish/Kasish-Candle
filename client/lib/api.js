export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Browser calls go through the Next.js proxy (/api). Server components call the API directly.
const base = () => (typeof window === 'undefined' ? process.env.API_URL || 'http://localhost:5000' : '');

export async function api(path, { method = 'GET', body, headers, cache = 'no-store', revalidate } = {}) {
  const res = await fetch(`${base()}/api${path}`, {
    method,
    credentials: 'include',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
    ...(revalidate ? { next: { revalidate } } : { cache }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.message || 'Something went wrong', res.status, data.errors);
  return data;
}

// Server-side helper that never throws (renders empty state if the API is down)
export async function safe(path, opts) {
  try { return await api(path, { revalidate: 60, ...opts }); } catch { return null; }
}

// A price of 0 means "not decided yet": shown as "Price coming soon" and not purchasable.
export const isPriced = (n) => Number(n) > 0;
export const PRICE_SOON = 'Price coming soon';

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
