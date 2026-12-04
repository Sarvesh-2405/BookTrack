const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

test('Production mode validates JWT_SECRET and serves built client/dist SPA', async () => {
  const distIndex = path.resolve(__dirname, '../../client/dist/index.html');
  assert.equal(fs.existsSync(distIndex), true, 'client/dist/index.html must exist after build');

  const prevNodeEnv = process.env.NODE_ENV;
  const prevJwt = process.env.JWT_SECRET;

  process.env.NODE_ENV = 'production';
  process.env.JWT_SECRET = 'prod-strong-secret-for-test-only-987654321';

  // Clear cached env and app modules so production settings load cleanly
  delete require.cache[require.resolve('../src/config/env')];
  delete require.cache[require.resolve('../src/app')];

  const app = require('../src/app');
  const srv = http.createServer(app);
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));

  try {
    const port = srv.address().port;
    const health = await fetch(`http://127.0.0.1:${port}/api/health`);
    const healthJson = await health.json();
    assert.equal(health.status, 200);
    assert.equal(healthJson.status, 'ok');

    const spaRes = await fetch(`http://127.0.0.1:${port}/books`);
    const spaHtml = await spaRes.text();
    assert.equal(spaRes.status, 200);
    assert.ok(spaHtml.includes('BookTrack'));
  } finally {
    await new Promise((resolve) => srv.close(resolve));
    process.env.NODE_ENV = prevNodeEnv;
    process.env.JWT_SECRET = prevJwt;
    delete require.cache[require.resolve('../src/config/env')];
    delete require.cache[require.resolve('../src/app')];
  }
});
