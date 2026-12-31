const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export default function robots() {
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/account', '/checkout', '/cart', '/api/', '/reset-password', '/verify-email', '/order-confirmation'] }], sitemap: `${SITE}/sitemap.xml` };
}
