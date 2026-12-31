require('dotenv').config({ quiet: true });
const fs = require('fs');
const { z } = require('zod');

/** Writes synchronously so the message is never lost when the process exits straight after (e.g. on Render). */
function fail(lines) {
  fs.writeSync(2, `\n[startup] ${lines.join('\n[startup] ')}\n\n`);
  process.exit(1);
}

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().default(5000),
  CLIENT_URL: z.string().default('http://localhost:3000'),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/kashe'),
  JWT_SECRET: z.string().optional(),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CROSS_SITE_COOKIES: z.string().default('false'),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('KASHÉ <no-reply@localhost>'),
  EMAIL_ENABLED: z.enum(['true', 'false']).default('true'), // "false" pauses all outgoing email; SMTP settings are kept
  ADMIN_NOTIFY_EMAIL: z.string().optional(),
  SHIPROCKET_EMAIL: z.string().optional(),
  SHIPROCKET_PASSWORD: z.string().optional(),
  SHIPROCKET_PICKUP_LOCATION: z.string().default('Primary'),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  fail(['Invalid environment variables:', ...parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`)]);
}
const env = parsed.data;
env.isProd = env.NODE_ENV === 'production';
env.isTest = env.NODE_ENV === 'test';

if (env.isProd) {
  const problems = [];
  if (!process.env.MONGODB_URI) problems.push('MONGODB_URI is not set (paste your MongoDB Atlas connection string).');
  else if (!/^mongodb(\+srv)?:\/\//.test(env.MONGODB_URI)) problems.push('MONGODB_URI must start with mongodb+srv:// or mongodb://');
  else if (/<db_password>|<password>/i.test(env.MONGODB_URI)) problems.push('MONGODB_URI still contains the <db_password> placeholder; replace it with the real password.');
  if (!env.JWT_SECRET) problems.push('JWT_SECRET is not set.');
  else if (env.JWT_SECRET.length < 32) problems.push(`JWT_SECRET is too short (${env.JWT_SECRET.length} characters; at least 32 required).`);
  if (!process.env.CLIENT_URL) problems.push('CLIENT_URL is not set (your website address, e.g. https://kashe-store.vercel.app).');
  else if (/\/$/.test(env.CLIENT_URL.trim())) problems.push('CLIENT_URL must not end with "/".');
  if (problems.length) {
    fail([
      'The server cannot start because of missing or invalid settings:',
      ...problems.map((p) => `  - ${p}`),
      'Add them in Render > your service > Environment, then save (Render redeploys automatically).',
    ]);
  }
}
if (!env.JWT_SECRET) env.JWT_SECRET = 'dev-only-insecure-secret-change-me-0123456789';

env.emailEnabled = env.EMAIL_ENABLED === 'true';

env.has = {
  razorpay: !!(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
  razorpayWebhook: !!env.RAZORPAY_WEBHOOK_SECRET,
  cloudinary: !!(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET),
  smtp: !!(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS),
  shiprocket: !!(env.SHIPROCKET_EMAIL && env.SHIPROCKET_PASSWORD),
};

module.exports = env;
