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
    require('./services/email').verify().then((r) => console.log(`SMTP: ${r.ok ? 'connected' : `not ready – ${r.error}`}`));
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
  console.error('Failed to start:', e.message);
  process.exit(1);
});
