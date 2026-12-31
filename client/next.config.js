/** @type {import('next').NextConfig} */
const API = process.env.API_URL || 'http://localhost:5000';
module.exports = {
  reactStrictMode: true,
  images: { remotePatterns: [{ protocol: 'https', hostname: 'res.cloudinary.com' }, { protocol: 'https', hostname: 'images.unsplash.com' }] },
  // Proxy API through the storefront so auth cookies stay first-party (same site)
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API}/api/:path*` }];
  },
};
