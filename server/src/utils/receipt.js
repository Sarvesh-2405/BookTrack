const crypto = require('crypto');

/**
 * Generates a unique human-readable receipt number for a sale.
 * Format: BT-YYYYMMDD-XXXXXX
 */
function generateReceiptNumber() {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `BT-${datePart}-${randomPart}`;
}

function getStockStatus(stockQuantity, lowStockThreshold) {
  if (stockQuantity <= 0) return 'OUT_OF_STOCK';
  if (stockQuantity <= lowStockThreshold) return 'LOW_STOCK';
  return 'IN_STOCK';
}

function formatCurrencyValue(decimalValue) {
  if (decimalValue === null || decimalValue === undefined) return 0;
  return Number(decimalValue);
}

module.exports = {
  generateReceiptNumber,
  getStockStatus,
  formatCurrencyValue,
};
