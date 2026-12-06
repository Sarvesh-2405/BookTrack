const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

let server;
let baseUrl;

const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
const sharedEmail = `concurrent_${suffix}@booktrack.test`;
const sharedPassword = 'Password@123';

let tokens = [];
let shopId;
let bookAId;
let variantAId;
let variantBId;

async function request(path, { method = 'GET', token, body, headers: extraHeaders } = {}) {
  const headers = { ...(extraHeaders || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });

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

  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Stall Coordinator',
      email: sharedEmail,
      password: sharedPassword,
      shopName: 'Concurrent Test Stall',
    },
  });
  assert.equal(reg.status, 201);
  shopId = reg.data.data.shop.id;

  // Create Book A (stock 7) and Book B (stock 20)
  const formA = new FormData();
  formA.append('title', 'Concurrent Book A');
  formA.append(
    'variants',
    JSON.stringify([{ language: 'Hindi', sellingPrice: 120, stockQuantity: 7, lowStockThreshold: 2 }])
  );
  const resA = await request('/api/books', {
    method: 'POST',
    token: reg.data.data.token,
    body: formA,
  });
  assert.equal(resA.status, 201);
  bookAId = resA.data.data.id;
  variantAId = resA.data.data.variants[0].id;

  const formB = new FormData();
  formB.append('title', 'Concurrent Book B');
  formB.append(
    'variants',
    JSON.stringify([{ language: 'English', sellingPrice: 100, stockQuantity: 20, lowStockThreshold: 2 }])
  );
  const resB = await request('/api/books', {
    method: 'POST',
    token: reg.data.data.token,
    body: formB,
  });
  assert.equal(resB.status, 201);
  variantBId = resB.data.data.variants[0].id;
});

test.after(async () => {
  if (shopId) {
    await prisma.sale.deleteMany({ where: { shopId } });
    await prisma.shop.deleteMany({ where: { id: shopId } });
  }
  await prisma.user.deleteMany({ where: { email: sharedEmail } });
  await prisma.$disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('1. 15 users log into the same account simultaneously', async () => {
  const loginCalls = Array.from({ length: 15 }, () =>
    request('/api/auth/login', {
      method: 'POST',
      body: { email: sharedEmail, password: sharedPassword },
    })
  );
  const results = await Promise.all(loginCalls);
  for (const r of results) {
    assert.equal(r.status, 200);
    assert.equal(r.data.data.shop.id, shopId);
    assert.ok(r.data.data.token);
  }
  tokens = results.slice(0, 10).map((r) => r.data.data.token);
  assert.equal(tokens.length, 10);
});

test('2. 10 simultaneous checkouts on 7 copies prevent overselling and keep unbroken stock ledger', async () => {
  const responses = await Promise.all(
    tokens.map((tok, idx) =>
      request('/api/sales', {
        method: 'POST',
        token: tok,
        body: {
          items: [{ variantId: variantAId, quantity: 2 }],
          paymentMethod: idx % 2 === 0 ? 'CASH' : 'UPI',
          customerName: `Buyer ${idx + 1}`,
        },
      })
    )
  );

  const succeeded = responses.filter((r) => r.status === 201);
  const rejected = responses.filter((r) => r.status === 400);

  assert.equal(succeeded.length, 3, 'Exactly 3 checkouts of 2 copies can succeed from 7 copies');
  assert.equal(rejected.length, 7, 'Remaining 7 checkouts must fail with insufficient stock');

  const receipts = new Set(succeeded.map((r) => r.data.data.receiptNumber));
  assert.equal(receipts.size, 3, 'All created sales must have unique receipt numbers');

  const variantRow = await prisma.bookVariant.findUnique({ where: { id: variantAId } });
  assert.equal(variantRow.stockQuantity, 1, 'Remaining stock must be exactly 7 - 6 = 1');

  const saleMovements = await prisma.stockMovement.findMany({
    where: { variantId: variantAId, movementType: 'SALE' },
    orderBy: [{ previousQuantity: 'desc' }],
  });
  assert.equal(saleMovements.length, 3);
  assert.deepEqual(
    saleMovements.map((m) => [m.previousQuantity, m.newQuantity]),
    [
      [7, 5],
      [5, 3],
      [3, 1],
    ]
  );
});

test('3. 10 simultaneous multi-book checkouts in reversed cart order complete with zero deadlocks', async () => {
  // Restock Book A by +19 so stockQuantity becomes 20
  const restockRes = await request(`/api/variants/${variantAId}/stock`, {
    method: 'PATCH',
    token: tokens[0],
    body: { mode: 'add', quantity: 19, notes: 'Restock before multi-book stress test' },
  });
  assert.equal(restockRes.status, 200);
  assert.equal(restockRes.data.data.stockQuantity, 20);

  const responses = await Promise.all(
    tokens.map((tok, idx) =>
      request('/api/sales', {
        method: 'POST',
        token: tok,
        body: {
          items:
            idx % 2 === 0
              ? [
                  { variantId: variantAId, quantity: 1 },
                  { variantId: variantBId, quantity: 1 },
                ]
              : [
                  { variantId: variantBId, quantity: 1 },
                  { variantId: variantAId, quantity: 1 },
                ],
          paymentMethod: 'CASH',
        },
      })
    )
  );

  for (const r of responses) {
    assert.equal(r.status, 201, `Expected 201, got ${r.status}: ${r.data?.message}`);
  }

  const [varA, varB] = await Promise.all([
    prisma.bookVariant.findUnique({ where: { id: variantAId } }),
    prisma.bookVariant.findUnique({ where: { id: variantBId } }),
  ]);
  assert.equal(varA.stockQuantity, 10);
  assert.equal(varB.stockQuantity, 10);
});

test('4. 10 simultaneous restocks and sales produce exact stock count with zero lost updates', async () => {
  const ops = [
    ...tokens.slice(0, 5).map((tok) =>
      request(`/api/variants/${variantAId}/stock`, {
        method: 'PATCH',
        token: tok,
        body: { mode: 'add', quantity: 4, notes: 'Concurrent restock' },
      })
    ),
    ...tokens.slice(5, 10).map((tok) =>
      request('/api/sales', {
        method: 'POST',
        token: tok,
        body: {
          items: [{ variantId: variantAId, quantity: 2 }],
          paymentMethod: 'UPI',
        },
      })
    ),
  ];

  const results = await Promise.all(ops);
  for (const r of results) {
    assert.ok(r.status === 200 || r.status === 201, `Unexpected failure: ${r.data?.message}`);
  }

  // Initial: 10, + (5 * 4 = 20) - (5 * 2 = 10) = 20
  const varA = await prisma.bookVariant.findUnique({ where: { id: variantAId } });
  assert.equal(varA.stockQuantity, 20);
});

test('5. Editing book title without changing stock does not overwrite live stock', async () => {
  const editForm = new FormData();
  editForm.append('title', 'Concurrent Book A Revised');
  editForm.append(
    'variants',
    JSON.stringify([{ id: variantAId, language: 'Hindi', sellingPrice: 120 }])
  );

  const [editRes, saleRes] = await Promise.all([
    request(`/api/books/${bookAId}`, {
      method: 'PUT',
      token: tokens[0],
      body: editForm,
    }),
    request('/api/sales', {
      method: 'POST',
      token: tokens[1],
      body: {
        items: [{ variantId: variantAId, quantity: 3 }],
        paymentMethod: 'CARD',
      },
    }),
  ]);

  assert.equal(editRes.status, 200);
  assert.equal(saleRes.status, 201);

  const varA = await prisma.bookVariant.findUnique({ where: { id: variantAId } });
  assert.equal(varA.stockQuantity, 17);
});

test('6. 5 simultaneous cancel requests on the same sale succeed only once and restore stock once', async () => {
  const createRes = await request('/api/sales', {
    method: 'POST',
    token: tokens[0],
    body: {
      items: [{ variantId: variantBId, quantity: 3 }],
      paymentMethod: 'CASH',
    },
  });
  assert.equal(createRes.status, 201);
  const saleId = createRes.data.data.id;

  const cancelResults = await Promise.all(
    tokens.slice(0, 5).map((tok) =>
      request(`/api/sales/${saleId}/cancel`, {
        method: 'POST',
        token: tok,
        body: { reason: 'Concurrent cancel click' },
      })
    )
  );

  const okCancels = cancelResults.filter((r) => r.status === 200);
  const rejectedCancels = cancelResults.filter((r) => r.status === 400);
  assert.equal(okCancels.length, 1);
  assert.equal(rejectedCancels.length, 4);

  const varB = await prisma.bookVariant.findUnique({ where: { id: variantBId } });
  assert.equal(varB.stockQuantity, 10, 'Stock must return to exact 10, never restored twice');

  const adjustments = await prisma.saleAdjustment.findMany({ where: { saleId } });
  assert.equal(adjustments.length, 1);
});

test('7. 5 simultaneous return requests cannot over-return or over-restore stock', async () => {
  const createRes = await request('/api/sales', {
    method: 'POST',
    token: tokens[0],
    body: {
      items: [{ variantId: variantBId, quantity: 3 }],
      paymentMethod: 'UPI',
    },
  });
  assert.equal(createRes.status, 201);
  const sale = createRes.data.data;
  const saleItemId = sale.items[0].id;

  const returnResults = await Promise.all(
    tokens.slice(0, 5).map((tok) =>
      request(`/api/sales/${sale.id}/return`, {
        method: 'POST',
        token: tok,
        body: {
          reason: 'Concurrent return click',
          items: [{ saleItemId, quantity: 1 }],
        },
      })
    )
  );

  const okReturns = returnResults.filter((r) => r.status === 200);
  const rejectedReturns = returnResults.filter((r) => r.status === 400);
  assert.equal(okReturns.length, 3);
  assert.equal(rejectedReturns.length, 2);

  const updatedSale = await prisma.sale.findUnique({
    where: { id: sale.id },
    include: { items: true, adjustments: true },
  });
  assert.equal(updatedSale.status, 'RETURNED');
  assert.equal(updatedSale.items[0].returnedQuantity, 3);
  assert.equal(updatedSale.adjustments.length, 3);

  const varB = await prisma.bookVariant.findUnique({ where: { id: variantBId } });
  assert.equal(varB.stockQuantity, 10);
});

test('8. Concurrent duplicate checkouts with same Idempotency-Key create only 1 sale', async () => {
  const key = `idem-${Date.now()}`;
  const results = await Promise.all(
    Array.from({ length: 5 }, () =>
      request('/api/sales', {
        method: 'POST',
        token: tokens[0],
        headers: { 'Idempotency-Key': key },
        body: {
          items: [{ variantId: variantBId, quantity: 2 }],
          paymentMethod: 'CASH',
        },
      })
    )
  );

  for (const r of results) {
    assert.equal(r.status, 201);
    assert.equal(r.data.data.id, results[0].data.data.id);
    assert.equal(r.data.data.receiptNumber, results[0].data.data.receiptNumber);
  }

  const varB = await prisma.bookVariant.findUnique({ where: { id: variantBId } });
  assert.equal(varB.stockQuantity, 8, 'Idempotent retry must deduct stock only once (10 -> 8)');
});

test('9. Dashboard, Reports, SalesChart, and DB inventory totals match 100%', async () => {
  const [dashRes, chartRes, salesRepRes, invRepRes, dbVariants] = await Promise.all([
    request('/api/dashboard/summary', { token: tokens[0] }),
    request('/api/dashboard/sales-chart?range=daily', { token: tokens[0] }),
    request('/api/reports/sales?period=daily', { token: tokens[0] }),
    request('/api/reports/inventory', { token: tokens[0] }),
    prisma.bookVariant.findMany({
      where: { shopId, isArchived: false, book: { archivedAt: null } },
    }),
  ]);

  assert.equal(dashRes.status, 200);
  assert.equal(chartRes.status, 200);
  assert.equal(salesRepRes.status, 200);
  assert.equal(invRepRes.status, 200);

  const dash = dashRes.data.data;
  const chart = chartRes.data.data;
  const salesRep = salesRepRes.data.data;
  const invRep = invRepRes.data.data;

  const exactDbUnits = dbVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
  assert.equal(dash.cards.availableStock, exactDbUnits);
  assert.equal(invRep.summary.totalUnits, exactDbUnits);

  const paymentSum = Number(
    (
      dash.dailyClosingSummary.cashSales +
      dash.dailyClosingSummary.upiSales +
      dash.dailyClosingSummary.cardSales +
      dash.dailyClosingSummary.otherSales
    ).toFixed(2)
  );
  assert.equal(dash.cards.todayRevenue, paymentSum);
  assert.equal(dash.cards.todayRevenue, salesRep.summary.totalRevenue);
  assert.equal(dash.cards.booksSoldToday, salesRep.summary.totalBooksSold);

  const todayBucket = chart[chart.length - 1];
  assert.equal(todayBucket.revenue, dash.cards.todayRevenue);
  assert.equal(todayBucket.booksSold, dash.cards.booksSoldToday);
});

test('10. 15 simultaneous dashboard and catalog reads succeed consistently', async () => {
  const reads = Array.from({ length: 15 }, (_, idx) =>
    Promise.all([
      request('/api/dashboard/summary', { token: tokens[idx % tokens.length] }),
      request('/api/books?stockStatus=available&limit=100', { token: tokens[idx % tokens.length] }),
    ])
  );
  const results = await Promise.all(reads);
  const firstRevenue = results[0][0].data.data.cards.todayRevenue;
  const firstStock = results[0][0].data.data.cards.availableStock;
  for (const [dRes, bRes] of results) {
    assert.equal(dRes.status, 200);
    assert.equal(bRes.status, 200);
    assert.equal(dRes.data.data.cards.todayRevenue, firstRevenue);
    assert.equal(dRes.data.data.cards.availableStock, firstStock);
  }
});

test('11. Stale price in checkout (expectedSubtotal) returns 409 Conflict instead of misbilling', async () => {
  // Cashier thinks variantB costs 100 (subtotal 100), while manager updates price to 135
  const bookRes = await request(`/api/books/${bookAId}`, { token: tokens[0] });
  assert.equal(bookRes.status, 200);
  const currentUpdatedAt = bookRes.data.data.updatedAt;

  const editForm = new FormData();
  editForm.append('title', 'Concurrent Book A Price Updated');
  editForm.append('expectedUpdatedAt', currentUpdatedAt);
  editForm.append(
    'variants',
    JSON.stringify([{ id: variantAId, language: 'Hindi', sellingPrice: 150 }])
  );
  const updRes = await request(`/api/books/${bookAId}`, {
    method: 'PUT',
    token: tokens[1],
    body: editForm,
  });
  assert.equal(updRes.status, 200);

  // Cashier with stale price 120 sends expectedSubtotal: 120 -> rejected cleanly with 409
  const staleCheckout = await request('/api/sales', {
    method: 'POST',
    token: tokens[0],
    body: {
      items: [{ variantId: variantAId, quantity: 1 }],
      expectedSubtotal: 120,
      paymentMethod: 'CASH',
    },
  });
  assert.equal(staleCheckout.status, 409);

  // Checkout with updated price 150 succeeds
  const freshCheckout = await request('/api/sales', {
    method: 'POST',
    token: tokens[0],
    body: {
      items: [{ variantId: variantAId, quantity: 1 }],
      expectedSubtotal: 150,
      paymentMethod: 'CASH',
    },
  });
  assert.equal(freshCheckout.status, 201);
});

test('12. Concurrent book edits reject stale expectedUpdatedAt (409) and protect archived stock', async () => {
  const bookRes = await request(`/api/books/${bookAId}`, { token: tokens[0] });
  const staleTimestamp = bookRes.data.data.updatedAt;

  // Manager A saves edit first
  const form1 = new FormData();
  form1.append('title', 'Concurrent Book A Final');
  form1.append('expectedUpdatedAt', staleTimestamp);
  form1.append('variants', JSON.stringify([{ id: variantAId, language: 'Hindi', sellingPrice: 150 }]));
  const res1 = await request(`/api/books/${bookAId}`, {
    method: 'PUT',
    token: tokens[0],
    body: form1,
  });
  assert.equal(res1.status, 200);

  // Manager B tries to save with stale timestamp -> 409 Conflict
  const form2 = new FormData();
  form2.append('title', 'Stale Overwrite Attempt');
  form2.append('expectedUpdatedAt', staleTimestamp);
  form2.append('variants', JSON.stringify([{ id: variantAId, language: 'Hindi', sellingPrice: 99 }]));
  const res2 = await request(`/api/books/${bookAId}`, {
    method: 'PUT',
    token: tokens[1],
    body: form2,
  });
  assert.equal(res2.status, 409);

  // Archiving book blocks subsequent stock update cleanly
  const archRes = await request(`/api/books/${bookAId}`, {
    method: 'DELETE',
    token: tokens[0],
  });
  assert.equal(archRes.status, 200);

  const stockAfterArchive = await request(`/api/variants/${variantAId}/stock`, {
    method: 'PATCH',
    token: tokens[1],
    body: { mode: 'add', quantity: 5 },
  });
  assert.equal(stockAfterArchive.status, 400);
});
