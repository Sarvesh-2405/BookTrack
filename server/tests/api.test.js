const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

let server;
let baseUrl;

const suffix = Date.now();
const sellerAEmail = `seller_a_${suffix}@booktrack.test`;
const sellerBEmail = `seller_b_${suffix}@booktrack.test`;

let tokenA;
let tokenB;
let bookIdA;
let hindiVariantId;
let englishVariantId;
let saleIdA;

async function request(path, { method = 'GET', token, body, isBinary = false } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });

  if (isBinary) {
    const buffer = Buffer.from(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, buffer };
  }

  const json = await res.json();
  return { status: res.status, data: json };
}

test.before(async () => {
  await prisma.$connect();
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  const users = await prisma.user.findMany({
    where: { email: { in: [sellerAEmail, sellerBEmail] } },
    select: { id: true },
  });
  const userIds = users.map((u) => u.id);
  if (userIds.length > 0) {
    const shops = await prisma.shop.findMany({
      where: { ownerUserId: { in: userIds } },
      select: { id: true },
    });
    const shopIds = shops.map((s) => s.id);
    if (shopIds.length > 0) {
      await prisma.sale.deleteMany({ where: { shopId: { in: shopIds } } });
      await prisma.shop.deleteMany({ where: { id: { in: shopIds } } });
    }
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  await prisma.$disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('1-2. Register and log in Seller A', async () => {
  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Seller Alpha',
      email: sellerAEmail,
      password: 'Password@123',
      shopName: 'Alpha Book Stall',
      contactNumber: '9876543210',
    },
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.data.success, true);
  assert.ok(reg.data.data.token);

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { email: sellerAEmail, password: 'Password@123' },
  });
  assert.equal(login.status, 200);
  tokenA = login.data.data.token;
  assert.ok(tokenA);
});

test('3-5. Add a book with multiple language variants and search for it', async () => {
  const form = new FormData();
  form.append('title', 'Bhagavad Gita');
  form.append('author', 'Vyasa');
  form.append(
    'variants',
    JSON.stringify([
      {
        language: 'Hindi',
        edition: 'Pocket',
        sellingPrice: 150,
        stockQuantity: 12,
        lowStockThreshold: 4,
      },
      {
        language: 'English',
        edition: 'Hardcover',
        sellingPrice: 220,
        stockQuantity: 5,
        lowStockThreshold: 3,
      },
    ])
  );

  const created = await request('/api/books', {
    method: 'POST',
    token: tokenA,
    body: form,
  });
  assert.equal(created.status, 201);
  bookIdA = created.data.data.id;
  assert.equal(created.data.data.variants.length, 2);

  hindiVariantId = created.data.data.variants.find((v) => v.language === 'Hindi').id;
  englishVariantId = created.data.data.variants.find((v) => v.language === 'English').id;

  const searchRes = await request('/api/books?search=Bhagavad&language=Hindi', {
    token: tokenA,
  });
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.data.data.items.length, 1);
});

test('6-9. Complete a sale, prevent overselling, verify stock reduction and sales history', async () => {
  const oversell = await request('/api/sales', {
    method: 'POST',
    token: tokenA,
    body: {
      items: [{ variantId: hindiVariantId, quantity: 99 }],
      paymentMethod: 'CASH',
    },
  });
  assert.equal(oversell.status, 400);

  const saleRes = await request('/api/sales', {
    method: 'POST',
    token: tokenA,
    body: {
      items: [{ variantId: hindiVariantId, quantity: 3 }],
      paymentMethod: 'UPI',
      customerName: 'Test Buyer',
    },
  });
  assert.equal(saleRes.status, 201);
  assert.equal(saleRes.data.data.totalAmount, 450);
  saleIdA = saleRes.data.data.id;

  // Check Hindi stock reduced 12 -> 9 while English remains 5
  const bookAfter = await request(`/api/books/${bookIdA}`, { token: tokenA });
  assert.equal(bookAfter.status, 200);
  const hindiAfter = bookAfter.data.data.variants.find((v) => v.id === hindiVariantId);
  const englishAfter = bookAfter.data.data.variants.find((v) => v.id === englishVariantId);
  assert.equal(hindiAfter.stockQuantity, 9);
  assert.equal(englishAfter.stockQuantity, 5);

  const history = await request('/api/sales?period=today', { token: tokenA });
  assert.equal(history.status, 200);
  assert.equal(history.data.data.items.length, 1);
  assert.equal(history.data.data.items[0].id, saleIdA);
});

test('10. Export sales to Excel (.xlsx)', async () => {
  const excel = await request('/api/reports/export?type=sales&period=today', {
    token: tokenA,
    isBinary: true,
  });
  assert.equal(excel.status, 200);
  assert.ok(
    excel.headers
      .get('content-type')
      .includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  );
  // XLSX files start with PK zip signature
  assert.equal(excel.buffer.slice(0, 2).toString(), 'PK');
});

test('11. Register Seller B and enforce strict multi-tenant data isolation', async () => {
  const regB = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Seller Beta',
      email: sellerBEmail,
      password: 'Password@123',
      shopName: 'Beta Book Stall',
    },
  });
  assert.equal(regB.status, 201);
  tokenB = regB.data.data.token;

  const booksB = await request('/api/books', { token: tokenB });
  assert.equal(booksB.status, 200);
  assert.equal(booksB.data.data.items.length, 0);

  const salesB = await request('/api/sales', { token: tokenB });
  assert.equal(salesB.status, 200);
  assert.equal(salesB.data.data.items.length, 0);

  const probeBook = await request(`/api/books/${bookIdA}`, { token: tokenB });
  assert.equal(probeBook.status, 404);

  const probeSale = await request(`/api/sales/${saleIdA}`, { token: tokenB });
  assert.equal(probeSale.status, 404);

  const probeSaleCreate = await request('/api/sales', {
    method: 'POST',
    token: tokenB,
    body: {
      items: [{ variantId: hindiVariantId, quantity: 1 }],
      paymentMethod: 'CASH',
    },
  });
  assert.equal(probeSaleCreate.status, 404);
});

test('12. Voice-based sales command parses Seller A inventory without changing stock and isolates Seller B', async () => {
  const voiceA = await request('/api/sales/voice-parse', {
    method: 'POST',
    token: tokenA,
    body: {
      transcript: 'Sell 2 Bhagavad Gita books in Hindi',
      cartQuantities: {},
    },
  });
  assert.equal(voiceA.status, 200);
  assert.equal(voiceA.data.data.status, 'MATCHED');
  assert.equal(voiceA.data.data.match.variantId, hindiVariantId);
  assert.equal(voiceA.data.data.match.requestedQuantity, 2);

  // Stock must NOT change from voice-parse alone (still 9)
  const bookAfterVoice = await request(`/api/books/${bookIdA}`, { token: tokenA });
  const hindiAfterVoice = bookAfterVoice.data.data.variants.find((v) => v.id === hindiVariantId);
  assert.equal(hindiAfterVoice.stockQuantity, 9);

  // Seller B cannot find Seller A's books via voice command
  const voiceB = await request('/api/sales/voice-parse', {
    method: 'POST',
    token: tokenB,
    body: {
      transcript: 'Sell 2 Bhagavad Gita books in Hindi',
    },
  });
  assert.equal(voiceB.status, 200);
  assert.equal(voiceB.data.data.status, 'NOT_FOUND');
});
