/** Usage: ADMIN_EMAIL=you@domain.com ADMIN_PASSWORD='strong-pass' npm run create-admin */
const env = require('../config/env');
const connectDB = require('../config/db');
const User = require('../models/User');
const { Admin } = require('../models/Catalog');

(async () => {
  const { ADMIN_EMAIL: addr, ADMIN_PASSWORD: pw } = env;
  if (!addr || !pw) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD');
  if (pw.length < 10) throw new Error('Admin password must be at least 10 characters');
  await connectDB();
  let user = await User.findOne({ email: addr.toLowerCase() });
  if (user) { user.role = 'admin'; user.password = pw; user.isActive = true; }
  else user = new User({ name: 'KASHÉ Admin', email: addr, password: pw, role: 'admin', emailVerified: true });
  await user.save();
  await Admin.updateOne({ user: user._id }, { $setOnInsert: { permissions: ['*'] } }, { upsert: true });
  console.log(`Admin ready: ${user.email}`);
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
