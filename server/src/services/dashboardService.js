const prisma = require('../config/prisma');
const { coalesceInFlight } = require('../utils/coalesce');

function getNetSaleAmount(sale) {
  if (sale.status === 'CANCELLED' || sale.status === 'RETURNED') return 0;
  const refunded = (sale.adjustments || []).reduce(
    (sum, adj) => sum + Number(adj.refundAmount),
    0
  );
  return Math.max(0, Number(sale.totalAmount) - refunded);
}

function getNetBooksSold(sale) {
  if (sale.status === 'CANCELLED' || sale.status === 'RETURNED') return 0;
  return (sale.items || []).reduce(
    (sum, item) => sum + Math.max(0, item.quantity - item.returnedQuantity),
    0
  );
}

async function getDashboardSummary(shopId) {
  return coalesceInFlight(`dashboard:summary:${shopId}`, async () => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

    const [
      totalBooks,
      activeVariants,
      monthSales,
      recentSalesRaw,
      topSellingRaw,
    ] = await Promise.all([
      prisma.book.count({
        where: { shopId, archivedAt: null },
      }),
      prisma.bookVariant.findMany({
        where: {
          shopId,
          isArchived: false,
          book: { archivedAt: null },
        },
        include: {
          book: {
            select: {
              id: true,
              title: true,
              author: true,
              coverImage: true,
              category: { select: { name: true } },
            },
          },
        },
      }),
      prisma.sale.findMany({
        where: {
          shopId,
          createdAt: { gte: startOfMonth },
          status: { in: ['COMPLETED', 'PARTIALLY_RETURNED'] },
        },
        include: {
          items: true,
          adjustments: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.sale.findMany({
        where: {
          shopId,
          status: { in: ['COMPLETED', 'PARTIALLY_RETURNED'] },
        },
        include: {
          items: true,
          adjustments: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.$queryRaw`
        SELECT
          si."book_id" AS "bookId",
          COALESCE(MAX(b.title), MAX(si."book_title_snapshot")) AS title,
          MAX(b."cover_image") AS "coverImage",
          SUM(GREATEST(0, si.quantity - si."returned_quantity"))::int AS "quantitySold",
          SUM(GREATEST(0, si.quantity - si."returned_quantity") * si."unit_price")::float8 AS revenue
        FROM "sale_items" si
        INNER JOIN "sales" s ON s.id = si."sale_id"
        LEFT JOIN "books" b ON b.id = si."book_id"
        WHERE s."shop_id" = ${shopId}
          AND s.status IN ('COMPLETED', 'PARTIALLY_RETURNED')
        GROUP BY si."book_id"
        HAVING SUM(GREATEST(0, si.quantity - si."returned_quantity")) > 0
        ORDER BY "quantitySold" DESC
        LIMIT 5
      `,
    ]);

    let availableStock = 0;
    let outOfStockVariants = 0;
    const lowStockAlerts = [];

    for (const v of activeVariants) {
      availableStock += v.stockQuantity;
      if (v.stockQuantity === 0) {
        outOfStockVariants += 1;
      }
      if (v.stockQuantity <= v.lowStockThreshold) {
        lowStockAlerts.push({
          variantId: v.id,
          bookId: v.book.id,
          title: v.book.title,
          author: v.book.author,
          coverImage: v.book.coverImage,
          categoryName: v.book.category?.name || null,
          language: v.language,
          edition: v.edition,
          stockQuantity: v.stockQuantity,
          lowStockThreshold: v.lowStockThreshold,
          sellingPrice: Number(v.sellingPrice),
          status: v.stockQuantity === 0 ? 'OUT_OF_STOCK' : 'LOW_STOCK',
        });
      }
    }

    lowStockAlerts.sort((a, b) => a.stockQuantity - b.stockQuantity);

    let todayRevenue = 0;
    let booksSoldToday = 0;
    let monthRevenue = 0;

    const dailyClosingSummary = {
      totalSales: 0,
      totalBooksSold: 0,
      totalRevenue: 0,
      cashSales: 0,
      upiSales: 0,
      cardSales: 0,
      otherSales: 0,
    };

    for (const sale of monthSales) {
      const netAmount = getNetSaleAmount(sale);
      const netBooks = getNetBooksSold(sale);
      monthRevenue += netAmount;

      if (sale.createdAt >= startOfToday) {
        todayRevenue += netAmount;
        booksSoldToday += netBooks;
        dailyClosingSummary.totalSales += 1;
        dailyClosingSummary.totalBooksSold += netBooks;
        dailyClosingSummary.totalRevenue += netAmount;

        if (sale.paymentMethod === 'CASH') dailyClosingSummary.cashSales += netAmount;
        else if (sale.paymentMethod === 'UPI') dailyClosingSummary.upiSales += netAmount;
        else if (sale.paymentMethod === 'CARD') dailyClosingSummary.cardSales += netAmount;
        else dailyClosingSummary.otherSales += netAmount;
      }
    }

    const topSellingBooks = (topSellingRaw || []).map((row) => ({
      bookId: row.bookId,
      title: row.title,
      coverImage: row.coverImage || null,
      quantitySold: Number(row.quantitySold) || 0,
      revenue: Number((Number(row.revenue) || 0).toFixed(2)),
    }));

    const recentSales = recentSalesRaw.map((sale) => {
      const activeItems = sale.items.filter((it) => it.quantity - it.returnedQuantity > 0);
      const firstItem = activeItems[0] || sale.items[0];
      return {
        id: sale.id,
        receiptNumber: sale.receiptNumber,
        primaryBookTitle: firstItem ? firstItem.bookTitleSnapshot : 'Book Sale',
        primaryLanguage: firstItem ? firstItem.languageSnapshot : '',
        extraItemsCount: Math.max(0, activeItems.length - 1),
        quantitySold: getNetBooksSold(sale),
        totalAmount: Number(getNetSaleAmount(sale).toFixed(2)),
        paymentMethod: sale.paymentMethod,
        status: sale.status,
        createdAt: sale.createdAt,
      };
    });

    return {
      cards: {
        totalBooks,
        totalVariants: activeVariants.length,
        availableStock,
        outOfStockBooks: outOfStockVariants,
        booksSoldToday,
        todayRevenue: Number(todayRevenue.toFixed(2)),
        monthRevenue: Number(monthRevenue.toFixed(2)),
      },
      dailyClosingSummary: {
        ...dailyClosingSummary,
        totalRevenue: Number(dailyClosingSummary.totalRevenue.toFixed(2)),
        cashSales: Number(dailyClosingSummary.cashSales.toFixed(2)),
        upiSales: Number(dailyClosingSummary.upiSales.toFixed(2)),
        cardSales: Number(dailyClosingSummary.cardSales.toFixed(2)),
        otherSales: Number(dailyClosingSummary.otherSales.toFixed(2)),
      },
      recentSales,
      topSellingBooks,
      lowStockAlerts: lowStockAlerts.slice(0, 12),
      totalLowStockCount: lowStockAlerts.length,
    };
  });
}

function toLocalDateKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

async function getSalesChart(shopId, range = 'daily') {
  const now = new Date();
  const buckets = [];

  if (range === 'monthly') {
    const start = new Date(now.getFullYear(), now.getMonth() - 11, 1, 0, 0, 0, 0);
    for (let i = 0; i < 12; i++) {
      const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      buckets.push({ key, label, revenue: 0, booksSold: 0, salesCount: 0 });
    }

    const sales = await prisma.sale.findMany({
      where: {
        shopId,
        createdAt: { gte: start },
        status: { in: ['COMPLETED', 'PARTIALLY_RETURNED'] },
      },
      include: { items: true, adjustments: true },
    });

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    for (const sale of sales) {
      const d = sale.createdAt;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.revenue += getNetSaleAmount(sale);
        bucket.booksSold += getNetBooksSold(sale);
        bucket.salesCount += 1;
      }
    }
  } else if (range === 'weekly') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 55, 0, 0, 0, 0);
    for (let w = 7; w >= 0; w--) {
      const weekEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - w * 7, 23, 59, 59, 999);
      const weekStart = new Date(weekEnd);
      weekStart.setDate(weekStart.getDate() - 6);
      weekStart.setHours(0, 0, 0, 0);
      const label = `${weekStart.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
      buckets.push({
        start: weekStart,
        end: weekEnd,
        label,
        revenue: 0,
        booksSold: 0,
        salesCount: 0,
      });
    }

    const sales = await prisma.sale.findMany({
      where: {
        shopId,
        createdAt: { gte: buckets[0].start },
        status: { in: ['COMPLETED', 'PARTIALLY_RETURNED'] },
      },
      include: { items: true, adjustments: true },
    });

    for (const sale of sales) {
      const bucket = buckets.find((b) => sale.createdAt >= b.start && sale.createdAt <= b.end);
      if (bucket) {
        bucket.revenue += getNetSaleAmount(sale);
        bucket.booksSold += getNetBooksSold(sale);
        bucket.salesCount += 1;
      }
    }
  } else {
    // Daily: last 14 days
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13, 0, 0, 0, 0);
    for (let i = 0; i < 14; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = toLocalDateKey(d);
      const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      buckets.push({ key, label, revenue: 0, booksSold: 0, salesCount: 0 });
    }

    const sales = await prisma.sale.findMany({
      where: {
        shopId,
        createdAt: { gte: start },
        status: { in: ['COMPLETED', 'PARTIALLY_RETURNED'] },
      },
      include: { items: true, adjustments: true },
    });

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    for (const sale of sales) {
      const localDate = toLocalDateKey(sale.createdAt);
      const bucket = bucketMap.get(localDate);
      if (bucket) {
        bucket.revenue += getNetSaleAmount(sale);
        bucket.booksSold += getNetBooksSold(sale);
        bucket.salesCount += 1;
      }
    }
  }

  return buckets.map(({ label, revenue, booksSold, salesCount }) => ({
    label,
    revenue: Number(revenue.toFixed(2)),
    booksSold,
    salesCount,
  }));
}

module.exports = {
  getDashboardSummary,
  getSalesChart,
};
