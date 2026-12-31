const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const morgan = require('morgan');
const env = require('./config/env');
const M = require('./middleware');
const payments = require('./controllers/payments');
const routes = require('./routes');

const app = express();
// Number of proxies in front of the app (Vercel rewrite + Render load balancer = 2) so rate limits see the real visitor IP.
// Check with GET /api/health -> "ip" should be your own public IP.
app.set('trust proxy', env.TRUST_PROXY);
app.disable('x-powered-by');

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.CLIENT_URL.split(',').map((s) => s.trim()), credentials: true }));
app.use(compression());
if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));

// Webhook needs the untouched raw body to validate Razorpay's signature – must precede express.json
app.post('/api/payments/webhook', express.raw({ type: '*/*', limit: '1mb' }), payments.webhook);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(mongoSanitize());
app.use('/api', M.apiLimiter, M.originCheck, routes);

app.use(M.notFound);
app.use(M.errorHandler);

module.exports = app;
