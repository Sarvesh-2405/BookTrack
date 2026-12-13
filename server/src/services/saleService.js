const prisma = require('../config/prisma');
const { AppError } = require('../utils/constants');
const { generateReceiptNumber } = require('../utils/receipt');
const { TX_OPTIONS, runWithRetry, lockVariantsByIds, lockSaleById } = require('../utils/dbLock');

function buildDateFilter(period, startDate, endDate) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (period === 'today') {
    return { gte: startOfToday, lte: endOfToday };
  }
  if (period === 'yesterday') {
    const start = new Date(startOfToday);
    start.setDate(start.getDate() - 1);
    const end = new Date(endOfToday);
    end.setDate(end.getDate() - 1);
    return { gte: start, lte: end };
  }
  if (period === '7d') {
    const start = new Date(startOfToday);
    start.setDate(start.getDate() - 6);
    return { gte: start, lte: endOfToday };
  }
  if (period === '30d') {
    const start = new Date(startOfToday);
    start.setDate(start.getDate() - 29);
    return { gte: start, lte: endOfToday };
  }
  if (period === 'custom' && (startDate || endDate)) {
    const filter = {};
    if (startDate) {
      filter.gte = new Date(`${startDate}T00:00:00.000`);
    }
    if (endDate) {
      filter.lte = new Date(`${endDate}T23:59:59.999`);
    }
    return filter;
  }

  return undefined;
}

function serializeSale(sale) {
  return {
    id: sale.id,
    shopId: sale.shopId,
    receiptNumber: sale.receiptNumber,
    customerName: sale.customerName,
    customerPhone: sale.customerPhone,
    subtotal: Number(sale.subtotal),
    discount: Number(sale.discount),
    donation: Number(sale.donation || 0),
    totalAmount: Number(sale.totalAmount),
    paymentMethod: sale.paymentMethod,
    status: sale.status,
    notes: sale.notes,
    cancelledAt: sale.cancelledAt,
    cancelReason: sale.cancelReason,
    createdAt: sale.createdAt,
    updatedAt: sale.updatedAt,
    soldBy: sale.soldBy || null,
    soldByName: sale.soldByName || null,
    shop: sale.shop
      ? {
          id: sale.shop.id,
          shopName: sale.shop.shopName,
          contactNumber: sale.shop.contactNumber,
          address: sale.shop.address,
          currency: sale.shop.currency,
        }
      : undefined,
    items: (sale.items || []).map((item) => ({
      id: item.id,
      bookId: item.bookId,
      variantId: item.variantId,
      bookTitleSnapshot: item.bookTitleSnapshot,
      authorSnapshot: item.authorSnapshot,
      languageSnapshot: item.languageSnapshot,
      editionSnapshot: item.editionSnapshot,
      quantity: item.quantity,
      returnedQuantity: item.returnedQuantity,
      unitPrice: Number(item.unitPrice),
      subtotal: Number(item.subtotal),
    })),
    adjustments: (sale.adjustments || []).map((adj) => ({
      id: adj.id,
      adjustmentType: adj.adjustmentType,
      reason: adj.reason,
      refundAmount: Number(adj.refundAmount),
      itemsJson: adj.itemsJson,
      createdAt: adj.createdAt,
    })),
  };
}

async function createSale(shopId, userId, payload) {
  // Combine any duplicate variant entries and sort deterministically to prevent deadlocks
  const mergedMap = new Map();
  for (const item of payload.items) {
    mergedMap.set(item.variantId, (mergedMap.get(item.variantId) || 0) + item.quantity);
  }
  const requestedItems = Array.from(mergedMap.entries())
    .map(([variantId, quantity]) => ({ variantId, quantity }))
    .sort((a, b) => a.variantId.localeCompare(b.variantId));

  const createdSale = await runWithRetry(async () => {
    let receiptAttempts = 0;
    while (true) {
      receiptAttempts += 1;
      try {
        return await prisma.$transaction(async (tx) => {
          const variantIds = requestedItems.map((i) => i.variantId);
          // Lock all variant rows in sorted order BEFORE reading stockQuantity
          await lockVariantsByIds(tx, shopId, variantIds);

          const variants = await tx.bookVariant.findMany({
            where: {
              id: { in: variantIds },
              shopId,
              isArchived: false,
              book: { archivedAt: null },
            },
            include: {
              book: true,
            },
          });

          const variantMap = new Map(variants.map((v) => [v.id, v]));

          let subtotal = 0;
          const preparedLines = [];

          for (const reqItem of requestedItems) {
            const variant = variantMap.get(reqItem.variantId);
            if (!variant) {
              throw new AppError('One or more selected books are unavailable in your inventory.', 404);
            }

            if (variant.stockQuantity < reqItem.quantity) {
              throw new AppError(
                `Insufficient stock for "${variant.book.title}" (${variant.language}). Only ${variant.stockQuantity} copies available.`,
                400
              );
            }

            const previousQuantity = variant.stockQuantity;
            const newQuantity = previousQuantity - reqItem.quantity;

            await tx.bookVariant.update({
              where: { id: variant.id },
              data: { stockQuantity: { decrement: reqItem.quantity } },
            });

            const unitPrice = Number(variant.sellingPrice);
            const lineSubtotal = Number((unitPrice * reqItem.quantity).toFixed(2));
            subtotal = Number((subtotal + lineSubtotal).toFixed(2));

            preparedLines.push({
              bookId: variant.bookId,
              variantId: variant.id,
              bookTitleSnapshot: variant.book.title,
              authorSnapshot: variant.book.author,
              languageSnapshot: variant.language,
              editionSnapshot: variant.edition,
              quantity: reqItem.quantity,
              unitPrice,
              subtotal: lineSubtotal,
              previousQuantity,
              newQuantity,
            });
          }

          const discount = Number((payload.discount || 0).toFixed(2));
          const donation = Number((payload.donation || 0).toFixed(2));
          if (
            payload.expectedSubtotal !== undefined &&
            Math.abs(subtotal - Number(payload.expectedSubtotal)) > 0.01
          ) {
            throw new AppError(
              `Book prices were updated while billing (subtotal changed from ${Number(
                payload.expectedSubtotal
              ).toFixed(2)} to ${subtotal.toFixed(2)}). Please review your cart and try again.`,
              409
            );
          }
          if (discount > subtotal) {
            throw new AppError('Discount cannot exceed the sale subtotal.', 400);
          }

          const totalAmount = Number((subtotal - discount + donation).toFixed(2));
          const receiptNumber = generateReceiptNumber();
          const soldByName = payload.soldByName?.trim() || null;

          const sale = await tx.sale.create({
            data: {
              shopId,
              soldByUserId: userId,
              soldByName,
              receiptNumber,
              customerName: payload.customerName?.trim() || null,
              customerPhone: payload.customerPhone?.trim() || null,
              subtotal,
              discount,
              donation,
              totalAmount,
              paymentMethod: payload.paymentMethod,
              status: 'COMPLETED',
              notes: payload.notes?.trim() || null,
              items: {
                create: preparedLines.map((line) => ({
                  bookId: line.bookId,
                  variantId: line.variantId,
                  bookTitleSnapshot: line.bookTitleSnapshot,
                  authorSnapshot: line.authorSnapshot,
                  languageSnapshot: line.languageSnapshot,
                  editionSnapshot: line.editionSnapshot,
                  quantity: line.quantity,
                  unitPrice: line.unitPrice,
                  subtotal: line.subtotal,
                })),
              },
            },
            include: {
              items: true,
              shop: true,
              soldBy: { select: { id: true, name: true } },
            },
          });

          await tx.stockMovement.createMany({
            data: preparedLines.map((line) => ({
              shopId,
              variantId: line.variantId,
              performedByUserId: userId,
              movementType: 'SALE',
              quantity: -line.quantity,
              previousQuantity: line.previousQuantity,
              newQuantity: line.newQuantity,
              referenceId: sale.id,
              notes: `Sold via receipt ${receiptNumber}${soldByName ? ` by ${soldByName}` : ''}`,
            })),
          });

          return sale;
        }, TX_OPTIONS);
      } catch (err) {
        if (err?.code === 'P2002' && receiptAttempts < 3) {
          continue;
        }
        throw err;
      }
    }
  });

  return serializeSale(createdSale);
}

async function listSales(shopId, query) {
  const {
    period = 'all',
    startDate,
    endDate,
    paymentMethod = '',
    status = '',
    search = '',
    page = 1,
    limit = 20,
  } = query;

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));
  const createdAtFilter = buildDateFilter(period, startDate, endDate);

  const where = {
    shopId,
    ...(createdAtFilter ? { createdAt: createdAtFilter } : {}),
    ...(paymentMethod ? { paymentMethod } : {}),
    ...(status ? { status } : {}),
  };

  const trimmed = search.trim();
  if (trimmed) {
    where.OR = [
      { receiptNumber: { contains: trimmed, mode: 'insensitive' } },
      { soldByName: { contains: trimmed, mode: 'insensitive' } },
      { customerName: { contains: trimmed, mode: 'insensitive' } },
      { customerPhone: { contains: trimmed, mode: 'insensitive' } },
      {
        items: {
          some: {
            bookTitleSnapshot: { contains: trimmed, mode: 'insensitive' },
          },
        },
      },
    ];
  }

  const [total, sales] = await Promise.all([
    prisma.sale.count({ where }),
    prisma.sale.findMany({
      where,
      include: {
        items: true,
        soldBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (pageNum - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items: sales.map(serializeSale),
    pagination: {
      page: pageNum,
      limit: pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

async function getSaleById(shopId, saleId) {
  const sale = await prisma.sale.findFirst({
    where: { id: saleId, shopId },
    include: {
      items: true,
      adjustments: { orderBy: { createdAt: 'desc' } },
      shop: true,
      soldBy: { select: { id: true, name: true } },
    },
  });

  if (!sale) {
    throw new AppError('Sale record not found.', 404);
  }

  return serializeSale(sale);
}

async function cancelSale(shopId, userId, saleId, reason) {
  const updated = await runWithRetry(() =>
    prisma.$transaction(async (tx) => {
      // Serialize concurrent cancel/return requests on the same receipt
      await lockSaleById(tx, shopId, saleId);

      const sale = await tx.sale.findFirst({
        where: { id: saleId, shopId },
        include: {
          items: { orderBy: { variantId: 'asc' } },
          adjustments: { select: { refundAmount: true } },
        },
      });

      if (!sale) {
        throw new AppError('Sale record not found.', 404);
      }

      if (sale.status === 'CANCELLED' || sale.status === 'RETURNED') {
        throw new AppError('This sale has already been cancelled or fully returned.', 400);
      }

      const variantIds = sale.items
        .filter((it) => it.quantity - it.returnedQuantity > 0)
        .map((it) => it.variantId);
      await lockVariantsByIds(tx, shopId, variantIds);

      const lockedVariants = variantIds.length
        ? await tx.bookVariant.findMany({
            where: { id: { in: variantIds }, shopId },
          })
        : [];
      const variantMap = new Map(lockedVariants.map((v) => [v.id, v]));

      const restoredItems = [];

      for (const item of sale.items) {
        const remainingQty = item.quantity - item.returnedQuantity;
        if (remainingQty <= 0) continue;

        const variant = variantMap.get(item.variantId);

        if (variant) {
          const previousQuantity = variant.stockQuantity;
          const newQuantity = previousQuantity + remainingQty;
          variant.stockQuantity = newQuantity;

          await tx.bookVariant.update({
            where: { id: variant.id },
            data: { stockQuantity: { increment: remainingQty } },
          });

          await tx.stockMovement.create({
            data: {
              shopId,
              variantId: variant.id,
              performedByUserId: userId,
              movementType: 'CANCELLATION',
              quantity: remainingQty,
              previousQuantity,
              newQuantity,
              referenceId: sale.id,
              notes: `Cancelled sale ${sale.receiptNumber}${reason ? `: ${reason}` : ''}`,
            },
          });
        }

        await tx.saleItem.update({
          where: { id: item.id },
          data: { returnedQuantity: item.quantity },
        });

        restoredItems.push({
          saleItemId: item.id,
          bookTitle: item.bookTitleSnapshot,
          language: item.languageSnapshot,
          quantityRestored: remainingQty,
        });
      }

      const priorRefunds = (sale.adjustments || []).reduce(
        (sum, adj) => sum + Number(adj.refundAmount),
        0
      );
      const refundAmount = Math.max(0, Number((Number(sale.totalAmount) - priorRefunds).toFixed(2)));

      await tx.saleAdjustment.create({
        data: {
          shopId,
          saleId: sale.id,
          performedByUserId: userId,
          adjustmentType: 'CANCEL',
          reason: reason?.trim() || 'Sale cancelled by seller',
          refundAmount,
          itemsJson: restoredItems,
        },
      });

      return tx.sale.update({
        where: { id: sale.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelReason: reason?.trim() || 'Cancelled by seller',
        },
        include: {
          items: true,
          adjustments: { orderBy: { createdAt: 'desc' } },
          shop: true,
          soldBy: { select: { id: true, name: true } },
        },
      });
    }, TX_OPTIONS)
  );

  return serializeSale(updated);
}

async function returnSaleItems(shopId, userId, saleId, payload) {
  // Merge duplicate saleItemIds in case the client submits the same line twice
  const mergedReturns = new Map();
  for (const item of payload.items) {
    mergedReturns.set(item.saleItemId, (mergedReturns.get(item.saleItemId) || 0) + item.quantity);
  }
  const requestedReturns = Array.from(mergedReturns.entries()).map(([saleItemId, quantity]) => ({
    saleItemId,
    quantity,
  }));

  const updated = await runWithRetry(() =>
    prisma.$transaction(async (tx) => {
      // Serialize concurrent cancel/return requests on the same receipt
      await lockSaleById(tx, shopId, saleId);

      const sale = await tx.sale.findFirst({
        where: { id: saleId, shopId },
        include: {
          items: true,
          adjustments: { select: { refundAmount: true } },
        },
      });

      if (!sale) {
        throw new AppError('Sale record not found.', 404);
      }

      if (sale.status === 'CANCELLED' || sale.status === 'RETURNED') {
        throw new AppError('This sale is already cancelled or fully returned.', 400);
      }

      const itemMap = new Map(sale.items.map((it) => [it.id, it]));
      const validatedReturns = [];
      let refundAmount = 0;

      for (const reqReturn of requestedReturns) {
        const saleItem = itemMap.get(reqReturn.saleItemId);
        if (!saleItem) {
          throw new AppError('Sale item not found in this receipt.', 404);
        }

        const returnable = saleItem.quantity - saleItem.returnedQuantity;
        if (reqReturn.quantity > returnable) {
          throw new AppError(
            `Cannot return ${reqReturn.quantity} copies of "${saleItem.bookTitleSnapshot}". Only ${returnable} copy/copies eligible for return.`,
            400
          );
        }

        const lineRefund = Number((Number(saleItem.unitPrice) * reqReturn.quantity).toFixed(2));
        refundAmount = Number((refundAmount + lineRefund).toFixed(2));
        validatedReturns.push({ saleItem, quantity: reqReturn.quantity, lineRefund });
      }

      // Lock all affected variant rows in deterministic ascending ID order
      const variantIds = validatedReturns.map((r) => r.saleItem.variantId);
      await lockVariantsByIds(tx, shopId, variantIds);

      const lockedVariants = variantIds.length
        ? await tx.bookVariant.findMany({
            where: { id: { in: variantIds }, shopId },
          })
        : [];
      const variantMap = new Map(lockedVariants.map((v) => [v.id, v]));

      const returnedDetails = [];

      for (const entry of validatedReturns) {
        const { saleItem, quantity, lineRefund } = entry;

        await tx.saleItem.update({
          where: { id: saleItem.id },
          data: { returnedQuantity: { increment: quantity } },
        });

        const variant = variantMap.get(saleItem.variantId);
        if (variant) {
          const previousQuantity = variant.stockQuantity;
          const newQuantity = previousQuantity + quantity;
          variant.stockQuantity = newQuantity;

          await tx.bookVariant.update({
            where: { id: variant.id },
            data: { stockQuantity: { increment: quantity } },
          });

          await tx.stockMovement.create({
            data: {
              shopId,
              variantId: variant.id,
              performedByUserId: userId,
              movementType: 'RETURN',
              quantity,
              previousQuantity,
              newQuantity,
              referenceId: sale.id,
              notes: `Return on ${sale.receiptNumber}${payload.reason ? `: ${payload.reason}` : ''}`,
            },
          });
        }

        returnedDetails.push({
          saleItemId: saleItem.id,
          bookTitle: saleItem.bookTitleSnapshot,
          language: saleItem.languageSnapshot,
          quantityReturned: quantity,
          refundAmount: lineRefund,
        });
      }

      // Cap refund at remaining net amount if discount was applied
      const priorRefunds = (sale.adjustments || []).reduce(
        (s, a) => s + Number(a.refundAmount),
        0
      );
      const maxRefundable = Math.max(0, Number((Number(sale.totalAmount) - priorRefunds).toFixed(2)));
      const finalRefund = Number(Math.min(refundAmount, maxRefundable).toFixed(2));

      await tx.saleAdjustment.create({
        data: {
          shopId,
          saleId: sale.id,
          performedByUserId: userId,
          adjustmentType: 'RETURN',
          reason: payload.reason?.trim() || 'Book return processed',
          refundAmount: finalRefund,
          itemsJson: returnedDetails,
        },
      });

      const refreshedItems = await tx.saleItem.findMany({
        where: { saleId: sale.id },
      });

      const allReturned = refreshedItems.every((it) => it.returnedQuantity >= it.quantity);

      return tx.sale.update({
        where: { id: sale.id },
        data: {
          status: allReturned ? 'RETURNED' : 'PARTIALLY_RETURNED',
        },
        include: {
          items: true,
          adjustments: { orderBy: { createdAt: 'desc' } },
          shop: true,
          soldBy: { select: { id: true, name: true } },
        },
      });
    }, TX_OPTIONS)
  );

  return serializeSale(updated);
}

module.exports = {
  createSale,
  listSales,
  getSaleById,
  cancelSale,
  returnSaleItems,
};
