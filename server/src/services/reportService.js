const ExcelJS = require('exceljs');
const prisma = require('../config/prisma');
const { getStockStatus } = require('../utils/receipt');

function resolvePeriodRange(period = 'monthly', startDate, endDate) {
  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  let start;
  let end = endOfToday;

  if (period === 'daily') {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  } else if (period === 'weekly') {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
  } else if (period === 'monthly') {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  } else if (period === 'custom') {
    start = startDate ? new Date(`${startDate}T00:00:00.000`) : new Date(now.getFullYear(), now.getMonth(), 1);
    end = endDate ? new Date(`${endDate}T23:59:59.999`) : endOfToday;
  } else {
    start = new Date(2000, 0, 1);
  }

  return { start, end };
}

async function getSalesReport(shopId, query) {
  const { period = 'monthly', startDate, endDate, paymentMethod = '' } = query;
  const { start, end } = resolvePeriodRange(period, startDate, endDate);

  const where = {
    shopId,
    createdAt: { gte: start, lte: end },
    status: { in: ['COMPLETED', 'PARTIALLY_RETURNED'] },
    ...(paymentMethod ? { paymentMethod } : {}),
  };

  const sales = await prisma.sale.findMany({
    where,
    include: {
      items: true,
      adjustments: true,
      soldBy: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  let totalRevenue = 0;
  let totalBooksSold = 0;
  const paymentBreakdown = { CASH: 0, UPI: 0, CARD: 0, OTHER: 0 };
  const languageMap = new Map();
  const bookMap = new Map();
  const salesItemsRows = [];

  for (const sale of sales) {
    const refunded = sale.adjustments.reduce((s, a) => s + Number(a.refundAmount), 0);
    const netSaleAmount = Math.max(0, Number(sale.totalAmount) - refunded);
    totalRevenue += netSaleAmount;

    paymentBreakdown[sale.paymentMethod] =
      (paymentBreakdown[sale.paymentMethod] || 0) + netSaleAmount;

    for (const item of sale.items) {
      const netQty = Math.max(0, item.quantity - item.returnedQuantity);
      if (netQty === 0) continue;

      totalBooksSold += netQty;
      const lineAmount = Number(item.unitPrice) * netQty;

      // Language breakdown
      const langEntry = languageMap.get(item.languageSnapshot) || {
        language: item.languageSnapshot,
        booksSold: 0,
        revenue: 0,
      };
      langEntry.booksSold += netQty;
      langEntry.revenue += lineAmount;
      languageMap.set(item.languageSnapshot, langEntry);

      // Book breakdown
      const bookEntry = bookMap.get(item.bookId) || {
        bookId: item.bookId,
        title: item.bookTitleSnapshot,
        booksSold: 0,
        revenue: 0,
      };
      bookEntry.booksSold += netQty;
      bookEntry.revenue += lineAmount;
      bookMap.set(item.bookId, bookEntry);

      salesItemsRows.push({
        saleId: sale.id,
        receiptNumber: sale.receiptNumber,
        createdAt: sale.createdAt,
        bookTitle: item.bookTitleSnapshot,
        language: item.languageSnapshot,
        quantity: netQty,
        unitPrice: Number(item.unitPrice),
        totalAmount: Number(lineAmount.toFixed(2)),
        paymentMethod: sale.paymentMethod,
        soldByName: sale.soldByName || sale.soldBy?.name || '-',
        customerName: sale.customerName || 'Walk-in',
      });
    }
  }

  return {
    range: { start, end },
    summary: {
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalSalesCount: sales.length,
      totalBooksSold,
      averageOrderValue: sales.length ? Number((totalRevenue / sales.length).toFixed(2)) : 0,
    },
    paymentBreakdown: Object.entries(paymentBreakdown).map(([method, amount]) => ({
      method,
      amount: Number(amount.toFixed(2)),
    })),
    languageWiseSales: Array.from(languageMap.values())
      .map((l) => ({ ...l, revenue: Number(l.revenue.toFixed(2)) }))
      .sort((a, b) => b.revenue - a.revenue),
    mostSoldBooks: Array.from(bookMap.values())
      .map((b) => ({ ...b, revenue: Number(b.revenue.toFixed(2)) }))
      .sort((a, b) => b.booksSold - a.booksSold)
      .slice(0, 10),
    sales: sales.map((s) => ({
      id: s.id,
      receiptNumber: s.receiptNumber,
      createdAt: s.createdAt,
      soldByName: s.soldByName || s.soldBy?.name || '-',
      customerName: s.customerName || 'Walk-in',
      paymentMethod: s.paymentMethod,
      itemCount: s.items.reduce((sum, i) => sum + Math.max(0, i.quantity - i.returnedQuantity), 0),
      totalAmount: Number(s.totalAmount),
      status: s.status,
    })),
    salesItems: salesItemsRows,
  };
}

async function getInventoryReport(shopId) {
  const variants = await prisma.bookVariant.findMany({
    where: {
      shopId,
      isArchived: false,
      book: { archivedAt: null },
    },
    include: {
      book: {
        include: {
          category: true,
        },
      },
    },
    orderBy: [{ book: { title: 'asc' } }, { language: 'asc' }],
  });

  const rows = variants.map((v) => {
    const status = getStockStatus(v.stockQuantity, v.lowStockThreshold);
    const price = Number(v.sellingPrice);
    return {
      variantId: v.id,
      bookId: v.bookId,
      title: v.book.title,
      author: v.book.author || '-',
      category: v.book.category?.name || 'Uncategorized',
      language: v.language,
      edition: v.edition || '-',
      isbn: v.isbn || '-',
      sellingPrice: price,
      availableStock: v.stockQuantity,
      lowStockThreshold: v.lowStockThreshold,
      stockValue: Number((price * v.stockQuantity).toFixed(2)),
      stockStatus:
        status === 'OUT_OF_STOCK'
          ? 'Out of Stock'
          : status === 'LOW_STOCK'
          ? 'Low Stock'
          : 'In Stock',
    };
  });

  const distinctBookIds = new Set(rows.map((r) => r.bookId));
  const totalUnits = rows.reduce((s, r) => s + r.availableStock, 0);
  const totalInventoryValue = rows.reduce((s, r) => s + r.stockValue, 0);
  const lowStockCount = rows.filter((r) => r.stockStatus === 'Low Stock').length;
  const outOfStockCount = rows.filter((r) => r.stockStatus === 'Out of Stock').length;

  return {
    summary: {
      totalTitles: distinctBookIds.size,
      totalVariants: rows.length,
      totalUnits,
      totalInventoryValue: Number(totalInventoryValue.toFixed(2)),
      lowStockCount,
      outOfStockCount,
    },
    items: rows,
  };
}

function styleHeaderRow(row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1D402F' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF143022' } },
    };
  });
}

async function generateExcelWorkbook(shop, query) {
  const { type = 'sales', period = 'monthly', startDate, endDate, paymentMethod = '' } = query;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'BookTrack';
  workbook.created = new Date();

  const currencyFormat = shop.currency === 'INR' ? '"₹"#,##0.00' : '#,##0.00';

  if (type === 'inventory') {
    const report = await getInventoryReport(shop.id);
    const sheet = workbook.addWorksheet('Inventory Report');

    sheet.mergeCells('A1:H1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = `${shop.shopName} — Inventory Report (${new Date().toLocaleDateString('en-IN')})`;
    titleCell.font = { bold: true, size: 13, color: { argb: 'FF1D402F' } };
    sheet.getRow(1).height = 26;

    const headerRow = sheet.addRow([
      'Book Title',
      'Author',
      'Category',
      'Language',
      'Edition',
      'Price',
      'Available Stock',
      'Stock Status',
    ]);
    styleHeaderRow(headerRow);

    for (const item of report.items) {
      const r = sheet.addRow([
        item.title,
        item.author,
        item.category,
        item.language,
        item.edition,
        item.sellingPrice,
        item.availableStock,
        item.stockStatus,
      ]);
      r.getCell(6).numFmt = currencyFormat;
    }

    const summaryRow = sheet.addRow([
      'TOTAL',
      '',
      '',
      `${report.summary.totalVariants} variants`,
      '',
      '',
      report.summary.totalUnits,
      `Value: ₹${report.summary.totalInventoryValue.toFixed(2)}`,
    ]);
    summaryRow.font = { bold: true };

    sheet.columns = [
      { width: 30 },
      { width: 22 },
      { width: 18 },
      { width: 14 },
      { width: 16 },
      { width: 14 },
      { width: 16 },
      { width: 16 },
    ];

    return {
      workbook,
      filename: `BookTrack_Inventory_${new Date().toISOString().slice(0, 10)}.xlsx`,
    };
  }

  const report = await getSalesReport(shop.id, { period, startDate, endDate, paymentMethod });

  if (type === 'sales_items') {
    const sheet = workbook.addWorksheet('Detailed Sales Items');

    sheet.mergeCells('A1:J1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = `${shop.shopName} — Detailed Sales Items Report`;
    titleCell.font = { bold: true, size: 13, color: { argb: 'FF1D402F' } };
    sheet.getRow(1).height = 26;

    const headerRow = sheet.addRow([
      'Sale ID',
      'Date',
      'Time',
      'Book Title',
      'Language',
      'Quantity',
      'Unit Price',
      'Total Amount',
      'Payment Method',
      'Sold By',
    ]);
    styleHeaderRow(headerRow);

    for (const row of report.salesItems) {
      const dt = new Date(row.createdAt);
      const r = sheet.addRow([
        row.receiptNumber,
        dt.toLocaleDateString('en-IN'),
        dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        row.bookTitle,
        row.language,
        row.quantity,
        row.unitPrice,
        row.totalAmount,
        row.paymentMethod,
        row.soldByName || '-',
      ]);
      r.getCell(7).numFmt = currencyFormat;
      r.getCell(8).numFmt = currencyFormat;
    }

    const totalRow = sheet.addRow([
      'TOTAL',
      '',
      '',
      '',
      '',
      report.summary.totalBooksSold,
      '',
      report.summary.totalRevenue,
      '',
      '',
    ]);
    totalRow.font = { bold: true };
    totalRow.getCell(8).numFmt = currencyFormat;

    sheet.columns = [
      { width: 20 },
      { width: 14 },
      { width: 12 },
      { width: 30 },
      { width: 14 },
      { width: 12 },
      { width: 14 },
      { width: 16 },
      { width: 16 },
      { width: 22 },
    ];

    return {
      workbook,
      filename: `BookTrack_Sales_Items_${new Date().toISOString().slice(0, 10)}.xlsx`,
    };
  }

  // Default: 'sales' report (includes Sales Summary + Line Items in same sheet or two sheets!)
  const sheet = workbook.addWorksheet('Sales Report');
  sheet.mergeCells('A1:J1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = `${shop.shopName} — Sales Report`;
  titleCell.font = { bold: true, size: 13, color: { argb: 'FF1D402F' } };
  sheet.getRow(1).height = 26;

  const headerRow = sheet.addRow([
    'Sale ID',
    'Date',
    'Time',
    'Book Title',
    'Language',
    'Quantity',
    'Unit Price',
    'Total Amount',
    'Payment Method',
    'Sold By',
  ]);
  styleHeaderRow(headerRow);

  for (const row of report.salesItems) {
    const dt = new Date(row.createdAt);
    const r = sheet.addRow([
      row.receiptNumber,
      dt.toLocaleDateString('en-IN'),
      dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      row.bookTitle,
      row.language,
      row.quantity,
      row.unitPrice,
      row.totalAmount,
      row.paymentMethod,
      row.soldByName || '-',
    ]);
    r.getCell(7).numFmt = currencyFormat;
    r.getCell(8).numFmt = currencyFormat;
  }

  const totalRow = sheet.addRow([
    'TOTAL',
    '',
    '',
    `${report.summary.totalSalesCount} sales`,
    '',
    report.summary.totalBooksSold,
    '',
    report.summary.totalRevenue,
    '',
    '',
  ]);
  totalRow.font = { bold: true };
  totalRow.getCell(8).numFmt = currencyFormat;

  sheet.columns = [
    { width: 20 },
    { width: 14 },
    { width: 12 },
    { width: 30 },
    { width: 14 },
    { width: 12 },
    { width: 14 },
    { width: 16 },
    { width: 16 },
    { width: 22 },
  ];

  return {
    workbook,
    filename: `BookTrack_Sales_Report_${new Date().toISOString().slice(0, 10)}.xlsx`,
  };
}

module.exports = {
  getSalesReport,
  getInventoryReport,
  generateExcelWorkbook,
};
