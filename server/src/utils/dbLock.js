const { Prisma } = require('@prisma/client');

const TX_OPTIONS = {
  maxWait: 10000,
  timeout: 15000,
};

function isRetryableDbError(err) {
  const pgCode = err?.meta?.code || err?.code;
  return pgCode === 'P2034' || pgCode === '40P01' || pgCode === '40001';
}

/**
 * Retries a transactional unit of work if PostgreSQL reports a transient deadlock
 * or serialization failure under heavy concurrent writes.
 */
async function runWithRetry(fn, maxAttempts = 3) {
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      return await fn(attempt);
    } catch (err) {
      if (attempt >= maxAttempts || !isRetryableDbError(err)) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 25 * attempt));
    }
  }
}

/**
 * Acquires row-level FOR UPDATE locks on variants in deterministic ascending ID order
 * so concurrent checkouts, restocks, returns, and cancellations cannot deadlock or read stale stock.
 */
async function lockVariantsByIds(tx, shopId, variantIds) {
  const sortedIds = Array.from(new Set((variantIds || []).filter(Boolean))).sort();
  if (sortedIds.length === 0) return;

  await tx.$queryRaw`
    SELECT id FROM "book_variants"
    WHERE "shop_id" = ${shopId} AND id IN (${Prisma.join(sortedIds)})
    ORDER BY id ASC
    FOR UPDATE
  `;
}

/**
 * Acquires a row-level FOR UPDATE lock on a sale record before checking its status
 * or modifying its returned quantities / adjustments.
 */
async function lockSaleById(tx, shopId, saleId) {
  await tx.$queryRaw`
    SELECT id FROM "sales"
    WHERE id = ${saleId} AND "shop_id" = ${shopId}
    FOR UPDATE
  `;
}

/**
 * Acquires a row-level FOR UPDATE lock on a book record before concurrent edits or archiving.
 */
async function lockBookById(tx, shopId, bookId) {
  await tx.$queryRaw`
    SELECT id FROM "books"
    WHERE id = ${bookId} AND "shop_id" = ${shopId}
    FOR UPDATE
  `;
}

module.exports = {
  TX_OPTIONS,
  runWithRetry,
  lockVariantsByIds,
  lockSaleById,
  lockBookById,
};
