/**
 * Runs the API test suite against a "kashe_test" database on the cluster in MONGODB_URI
 * (used when the in-memory MongoDB cannot start on this machine). Your real "kashe" database is never touched.
 *   npm run test:db
 */
require('dotenv').config({ quiet: true });
const { spawnSync } = require('child_process');

const uri = process.env.MONGODB_URI;
if (!uri || !/mongodb(\+srv)?:\/\//.test(uri)) { console.error('MONGODB_URI is not set in server/.env'); process.exit(1); }
const testUri = uri.replace(/^(mongodb(?:\+srv)?:\/\/[^/]+\/)([^?]*)/, '$1kashe_test');

const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', 'tests/api.test.js'], {
  stdio: 'inherit', env: { ...process.env, TEST_MONGODB_URI: testUri, NODE_ENV: 'test' },
});
process.exit(r.status ?? 1);
