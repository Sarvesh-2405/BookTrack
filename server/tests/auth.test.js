const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const prisma = require('../src/config/prisma');
const app = require('../src/app');

test('POST /api/auth/register creates user, shop, membership, and default categories', async () => {
  const origFindUnique = prisma.user.findUnique;
  const origTransaction = prisma.$transaction;

  let createdCategories = 0;
  prisma.user.findUnique = async () => null;
  prisma.$transaction = async (fn) =>
    fn({
      user: {
        create: async ({ data }) => ({
          id: 'user-1',
          ...data,
          createdAt: new Date(),
        }),
      },
      shop: {
        create: async ({ data }) => ({
          id: 'shop-1',
          ...data,
        }),
      },
      shopMember: {
        create: async ({ data }) => ({
          id: 'member-1',
          ...data,
        }),
      },
      category: {
        createMany: async ({ data }) => {
          createdCategories = data.length;
          return { count: data.length };
        },
      },
    });

  const srv = http.createServer(app);
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));

  try {
    const port = srv.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Rajesh Sharma',
        email: 'rajesh@stall.in',
        password: 'Password@123',
        shopName: 'Anand Books',
        contactNumber: '9820144510',
      }),
    });

    const json = await res.json();
    assert.equal(res.status, 201);
    assert.equal(json.success, true);
    assert.ok(json.data.token);
    assert.equal(json.data.shop.shopName, 'Anand Books');
    assert.equal(json.data.user.email, 'rajesh@stall.in');
    assert.equal(createdCategories, 9);
  } finally {
    prisma.user.findUnique = origFindUnique;
    prisma.$transaction = origTransaction;
    await new Promise((resolve) => srv.close(resolve));
  }
});
