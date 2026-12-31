const env = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');
const { sweepExpiredOrders } = require('./services/orders');

(async () => {
  await connectDB();
  console.log('MongoDB connected');
  const server = app.listen(env.PORT, () => {
    console.log(`KASHÉ API listening on :${env.PORT} (${env.NODE_ENV})`);
    console.log('Integrations:', JSON.stringify(env.has));
    // Live checks (non-blocking) so misconfigured credentials show up in the logs immediately
    require('./services/email').verify().then((r) => console.log(`SMTP: ${r.ok ? 'connected' : r.paused ? 'paused (EMAIL_ENABLED=false) – no emails will be sent' : `not ready – ${r.error}`}`));
    if (env.has.razorpay) {
      require('./services/payment').checkKeys()
        .then((r) => console.log(`Razorpay: keys valid (${r.mode} mode)`))
        .catch((e) => console.log(`Razorpay: ${e.message}`));
    }
    if (env.has.razorpay && !env.has.razorpayWebhook) console.log('Razorpay: webhook secret not set – payments rely on browser verification and the reconciliation sweep');
  });

  // Release stock held by abandoned online-payment orders
  setInterval(() => sweepExpiredOrders().catch((e) => console.error('[sweep]', e.message)), 5 * 60 * 1000).unref();

  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
})().catch((e) => {
  const msg = String(e?.message || e);
  const hints = [];
  if (/bad auth|authentication failed/i.test(msg)) hints.push('MongoDB rejected the username/password in MONGODB_URI. Check the password (Atlas > Database Access).');
  if (/ServerSelection|ReplicaSetNoPrimary|timed out|ETIMEDOUT|whitelist|not authorized to access/i.test(e?.name + msg)) {
    hints.push('Could not reach MongoDB Atlas. In Atlas > Network Access add 0.0.0.0/0 (Allow access from anywhere): Render has no fixed IP.');
  }
  if (/querySrv|ENOTFOUND/i.test(msg)) hints.push('The cluster address in MONGODB_URI could not be found. Copy the connection string again from Atlas > Connect > Drivers.');
  if (/ECONNREFUSED 127\.0\.0\.1/.test(msg)) hints.push('MONGODB_URI points to this machine (localhost). Set it to your Atlas connection string.');
  require('fs').writeSync(2, `\n[startup] Failed to start: ${msg}\n${hints.map((h) => `[startup] Hint: ${h}\n`).join('')}\n`);
  process.exit(1);
});
