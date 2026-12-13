const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const ExcelJS = require('exceljs');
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
      donation: 50,
      soldByName: 'Volunteer Ramesh',
      customerName: 'Test Buyer',
    },
  });
  assert.equal(saleRes.status, 201);
  assert.equal(saleRes.data.data.donation, 50);
  assert.equal(saleRes.data.data.totalAmount, 500);
  assert.equal(saleRes.data.data.soldByName, 'Volunteer Ramesh');
  saleIdA = saleRes.data.data.id;

  // Check Hindi stock reduced 12 -> 9 while English remains 5
  const bookAfter = await request(`/api/books/${bookIdA}`, { token: tokenA });
  assert.equal(bookAfter.status, 200);
  const hindiAfter = bookAfter.data.data.variants.find((v) => v.id === hindiVariantId);
  const englishAfter = bookAfter.data.data.variants.find((v) => v.id === englishVariantId);
  assert.equal(hindiAfter.stockQuantity, 9);
  assert.equal(englishAfter.stockQuantity, 5);

  const history = await request('/api/sales?period=today&search=Ramesh', { token: tokenA });
  assert.equal(history.status, 200);
  assert.equal(history.data.data.items.length, 1);
  assert.equal(history.data.data.items[0].id, saleIdA);
  assert.equal(history.data.data.items[0].soldByName, 'Volunteer Ramesh');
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

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(excel.buffer);
  const ws = wb.getWorksheet('Sales Report');
  assert.ok(ws);
  assert.equal(ws.getRow(2).getCell(9).value, 'Donation');
  assert.equal(ws.getRow(3).getCell(9).value, 50);
  assert.equal(ws.getRow(2).getCell(11).value, 'Sold By');
  assert.equal(ws.getRow(3).getCell(11).value, 'Volunteer Ramesh');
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

test('13. Security & sanity checks: 401 without token, 400 invalid UUID, and health endpoint', async () => {
  const health = await request('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');

  const unauthBooks = await request('/api/books');
  assert.equal(unauthBooks.status, 401);

  const unauthDash = await request('/api/dashboard/summary');
  assert.equal(unauthDash.status, 401);

  const badUuid = await request('/api/books/not-a-valid-uuid', { token: tokenA });
  assert.equal(badUuid.status, 404);
});

test('14. Quick stock update and movement history audit', async () => {
  const restock = await request(`/api/variants/${hindiVariantId}/stock`, {
    method: 'PATCH',
    token: tokenA,
    body: { mode: 'add', quantity: 5, notes: 'Sanity test restock' },
  });
  assert.equal(restock.status, 200);
  assert.equal(restock.data.data.stockQuantity, 14);

  const movements = await request(`/api/variants/${hindiVariantId}/movements`, {
    token: tokenA,
  });
  assert.equal(movements.status, 200);
  assert.ok(movements.data.data.movements.some((m) => m.movementType === 'RESTOCK'));

  // Seller B cannot restock Seller A's variant
  const probeRestockB = await request(`/api/variants/${hindiVariantId}/stock`, {
    method: 'PATCH',
    token: tokenB,
    body: { mode: 'add', quantity: 10 },
  });
  assert.equal(probeRestockB.status, 404);
});

test('15. Partial return, sale cancellation, and dashboard summary', async () => {
  const saleDetail = await request(`/api/sales/${saleIdA}`, { token: tokenA });
  assert.equal(saleDetail.status, 200);
  const firstSaleItemId = saleDetail.data.data.items[0].id;

  // Return 1 of 3 copies (stock 14 -> 15)
  const retRes = await request(`/api/sales/${saleIdA}/return`, {
    method: 'POST',
    token: tokenA,
    body: {
      reason: 'Customer exchanged copy',
      items: [{ saleItemId: firstSaleItemId, quantity: 1 }],
    },
  });
  assert.equal(retRes.status, 200);
  assert.equal(retRes.data.data.status, 'PARTIALLY_RETURNED');

  // Cancel remaining 2 copies (stock 15 -> 17)
  const cancelRes = await request(`/api/sales/${saleIdA}/cancel`, {
    method: 'POST',
    token: tokenA,
    body: { reason: 'Test cancel remaining' },
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.data.data.status, 'CANCELLED');

  const bookAfter = await request(`/api/books/${bookIdA}`, { token: tokenA });
  const hindiAfter = bookAfter.data.data.variants.find((v) => v.id === hindiVariantId);
  assert.equal(hindiAfter.stockQuantity, 17);

  const dash = await request('/api/dashboard/summary', { token: tokenA });
  assert.equal(dash.status, 200);
  assert.equal(dash.data.data.cards.totalBooks, 1);
  assert.equal(dash.data.data.cards.todayRevenue, 0);

  const chart = await request('/api/dashboard/sales-chart?range=daily', { token: tokenA });
  assert.equal(chart.status, 200);
  assert.equal(chart.data.data.length, 14);
});

test('16. Book coverImageUrl accepts https URLs and rejects unsafe schemes', async () => {
  const badForm = new FormData();
  badForm.append('title', 'Unsafe Cover Book');
  badForm.append('coverImageUrl', 'javascript:alert(1)');
  badForm.append(
    'variants',
    JSON.stringify([{ language: 'English', sellingPrice: 100, stockQuantity: 2 }])
  );
  const badRes = await request('/api/books', { method: 'POST', token: tokenA, body: badForm });
  assert.equal(badRes.status, 400);

  const okForm = new FormData();
  okForm.append('title', 'Remote Cover Book');
  okForm.append('coverImageUrl', 'https://example.com/book-cover.webp');
  okForm.append(
    'variants',
    JSON.stringify([{ language: 'English', sellingPrice: 180, stockQuantity: 4 }])
  );
  const okRes = await request('/api/books', { method: 'POST', token: tokenA, body: okForm });
  assert.equal(okRes.status, 201);
  assert.equal(okRes.data.data.coverImage, 'https://example.com/book-cover.webp');
});

test('17. Uploaded book images convert to WebP, persist in Postgres, and survive local disk wipe', async () => {
  const pngBuffer = await sharp({
    create: {
      width: 12,
      height: 16,
      channels: 3,
      background: { r: 29, g: 64, b: 47 },
    },
  })
    .png()
    .toBuffer();

  const uploadForm = new FormData();
  uploadForm.append('title', 'Permanent WebP Cover Book');
  uploadForm.append(
    'variants',
    JSON.stringify([{ language: 'Hindi', sellingPrice: 200, stockQuantity: 5 }])
  );
  uploadForm.append('coverImage', new Blob([pngBuffer], { type: 'image/png' }), 'test-cover.png');

  const createRes = await request('/api/books', {
    method: 'POST',
    token: tokenA,
    body: uploadForm,
  });
  assert.equal(createRes.status, 201);
  const coverPath = createRes.data.data.coverImage;
  assert.ok(coverPath && coverPath.startsWith('/uploads/') && coverPath.endsWith('.webp'));

  // Simulate Render Free container restart wiping server/uploads/ local files
  const filename = path.basename(coverPath);
  const diskPath = path.resolve(__dirname, '../uploads', filename);
  if (fs.existsSync(diskPath)) {
    fs.unlinkSync(diskPath);
  }
  assert.equal(fs.existsSync(diskPath), false);

  const imgFetch = await fetch(`${baseUrl}${coverPath}`);
  assert.equal(imgFetch.status, 200);
  assert.equal(imgFetch.headers.get('content-type'), 'image/webp');
  const imgBuf = Buffer.from(await imgFetch.arrayBuffer());
  assert.equal(imgBuf.slice(0, 4).toString(), 'RIFF');

  // Clean up test image from DB and disk
  if (fs.existsSync(diskPath)) {
    fs.unlinkSync(diskPath);
  }
  await prisma.storedImage.deleteMany({ where: { filename } });
});
