const prisma = require('../config/prisma');
const { AppError } = require('../utils/constants');
const { getStockStatus } = require('../utils/receipt');
const { variantInputSchema } = require('../validators/bookValidator');
const { removeUploadedFile } = require('../middleware/upload');
const { TX_OPTIONS, runWithRetry, lockVariantsByIds, lockBookById } = require('../utils/dbLock');
const { coalesceInFlight } = require('../utils/coalesce');

function formatVariant(v) {
  return {
    id: v.id,
    bookId: v.bookId,
    language: v.language,
    edition: v.edition,
    isbn: v.isbn,
    sku: v.sku,
    sellingPrice: Number(v.sellingPrice),
    purchaseCost: v.purchaseCost !== null ? Number(v.purchaseCost) : null,
    stockQuantity: v.stockQuantity,
    lowStockThreshold: v.lowStockThreshold,
    stockStatus: getStockStatus(v.stockQuantity, v.lowStockThreshold),
    isArchived: v.isArchived,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}

function formatBook(book) {
  const variants = (book.variants || []).map(formatVariant);
  const totalStock = variants.reduce((sum, v) => sum + v.stockQuantity, 0);
  const prices = variants.map((v) => v.sellingPrice);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;

  return {
    id: book.id,
    shopId: book.shopId,
    categoryId: book.categoryId,
    category: book.category ? { id: book.category.id, name: book.category.name } : null,
    title: book.title,
    author: book.author,
    description: book.description,
    coverImage: book.coverImage,
    archivedAt: book.archivedAt,
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
    totalStock,
    minPrice,
    maxPrice,
    variants,
  };
}

function parseVariantsPayload(rawVariants) {
  let list = rawVariants;
  if (typeof rawVariants === 'string') {
    try {
      list = JSON.parse(rawVariants);
    } catch {
      throw new AppError('Invalid variants JSON format.', 400);
    }
  }

  if (!Array.isArray(list) || list.length === 0) {
    throw new AppError('At least one language variant is required.', 400);
  }

  const parsedVariants = [];
  for (const item of list) {
    const res = variantInputSchema.safeParse(item);
    if (!res.success) {
      throw new AppError(res.error.issues[0]?.message || 'Invalid variant data.', 400);
    }
    if (!res.data.id && res.data.stockQuantity === undefined) {
      throw new AppError(`Stock quantity is required for ${res.data.language}.`, 400);
    }
    parsedVariants.push(res.data);
  }

  return parsedVariants;
}

async function listBooks(shopId, query) {
  const {
    search = '',
    language = '',
    categoryId = '',
    stockStatus = 'all',
    sort = 'newest',
    includeArchived = 'false',
    page = 1,
    limit = 24,
  } = query;

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 24));
  const coalesceKey = `books:list:${shopId}:${search.trim()}:${language}:${categoryId}:${stockStatus}:${sort}:${includeArchived}:${pageNum}:${pageSize}`;

  return coalesceInFlight(coalesceKey, async () => {

  const where = {
    shopId,
    ...(includeArchived === 'true' ? {} : { archivedAt: null }),
    ...(categoryId ? { categoryId } : {}),
  };

  const trimmedSearch = search.trim();
  if (trimmedSearch) {
    where.OR = [
      { title: { contains: trimmedSearch, mode: 'insensitive' } },
      { author: { contains: trimmedSearch, mode: 'insensitive' } },
      {
        variants: {
          some: {
            isArchived: false,
            OR: [
              { isbn: { contains: trimmedSearch, mode: 'insensitive' } },
              { sku: { contains: trimmedSearch, mode: 'insensitive' } },
            ],
          },
        },
      },
    ];
  }

  if (language) {
    where.variants = {
      some: {
        isArchived: false,
        language: { equals: language, mode: 'insensitive' },
      },
    };
  }

  const allMatchingBooks = await prisma.book.findMany({
    where,
    include: {
      category: true,
      variants: {
        where: { isArchived: false },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  let formatted = allMatchingBooks
    .map(formatBook)
    .filter((b) => b.variants.length > 0 || includeArchived === 'true');

  if (stockStatus === 'available') {
    formatted = formatted.filter((b) =>
      b.variants.some((v) => v.stockQuantity > 0)
    );
  } else if (stockStatus === 'low_stock') {
    formatted = formatted.filter((b) =>
      b.variants.some((v) => v.stockQuantity > 0 && v.stockQuantity <= v.lowStockThreshold)
    );
  } else if (stockStatus === 'out_of_stock') {
    formatted = formatted.filter((b) =>
      b.variants.some((v) => v.stockQuantity === 0)
    );
  }

  formatted.sort((a, b) => {
    switch (sort) {
      case 'title_asc':
        return a.title.localeCompare(b.title);
      case 'title_desc':
        return b.title.localeCompare(a.title);
      case 'price_asc':
        return a.minPrice - b.minPrice;
      case 'price_desc':
        return b.minPrice - a.minPrice;
      case 'stock_asc':
        return a.totalStock - b.totalStock;
      case 'stock_desc':
        return b.totalStock - a.totalStock;
      case 'newest':
      default:
        return new Date(b.createdAt) - new Date(a.createdAt);
    }
  });

  const total = formatted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const offset = (pageNum - 1) * pageSize;
  const items = formatted.slice(offset, offset + pageSize);

  // Also return distinct languages present in the shop's inventory for quick filter chips
  const languageRows = await prisma.bookVariant.findMany({
    where: {
      shopId,
      isArchived: false,
      book: { archivedAt: null },
    },
    distinct: ['language'],
    select: { language: true },
    orderBy: { language: 'asc' },
  });

    return {
      items,
      availableLanguages: languageRows.map((r) => r.language),
      pagination: {
        page: pageNum,
        limit: pageSize,
        total,
        totalPages,
      },
    };
  });
}

async function getBookById(shopId, bookId) {
  const book = await prisma.book.findFirst({
    where: { id: bookId, shopId },
    include: {
      category: true,
      variants: {
        where: { isArchived: false },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!book) {
    throw new AppError('Book not found.', 404);
  }

  const movements = await prisma.stockMovement.findMany({
    where: {
      shopId,
      variantId: { in: book.variants.map((v) => v.id) },
    },
    include: {
      variant: { select: { language: true, edition: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });

  return {
    ...formatBook(book),
    stockMovements: movements,
  };
}

async function createBook(shopId, userId, payload, coverImagePath) {
  const title = payload.title?.trim();
  if (!title) {
    throw new AppError('Book title is required.', 400);
  }

  let categoryId = payload.categoryId || null;
  if (categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: categoryId, shopId },
    });
    if (!category) {
      throw new AppError('Selected category does not belong to your shop.', 400);
    }
  }

  const variants = parseVariantsPayload(payload.variants);

  const createdBook = await prisma.$transaction(async (tx) => {
    const book = await tx.book.create({
      data: {
        shopId,
        categoryId,
        title,
        author: payload.author?.trim() || null,
        description: payload.description?.trim() || null,
        coverImage: coverImagePath || null,
      },
    });

    for (const v of variants) {
      const createdVariant = await tx.bookVariant.create({
        data: {
          shopId,
          bookId: book.id,
          language: v.language,
          edition: v.edition?.trim() || null,
          isbn: v.isbn?.trim() || null,
          sku: v.sku?.trim() || null,
          sellingPrice: v.sellingPrice,
          purchaseCost: v.purchaseCost ?? null,
          stockQuantity: v.stockQuantity,
          lowStockThreshold: v.lowStockThreshold ?? 5,
        },
      });

      await tx.stockMovement.create({
        data: {
          shopId,
          variantId: createdVariant.id,
          performedByUserId: userId,
          movementType: 'INITIAL',
          quantity: v.stockQuantity,
          previousQuantity: 0,
          newQuantity: v.stockQuantity,
          notes: 'Initial stock on book creation',
        },
      });
    }

    return tx.book.findUnique({
      where: { id: book.id },
      include: {
        category: true,
        variants: {
          where: { isArchived: false },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  });

  return formatBook(createdBook);
}

async function updateBook(shopId, userId, bookId, payload, newCoverImagePath) {
  const parsedVariants = payload.variants ? parseVariantsPayload(payload.variants) : null;

  const { updatedBook, previousCoverImage } = await runWithRetry(() =>
    prisma.$transaction(async (tx) => {
      await lockBookById(tx, shopId, bookId);

      const existing = await tx.book.findFirst({
        where: { id: bookId, shopId },
      });

      if (!existing) {
        throw new AppError('Book not found.', 404);
      }

      if (
        payload.expectedUpdatedAt &&
        existing.updatedAt.toISOString() !== String(payload.expectedUpdatedAt)
      ) {
        throw new AppError(
          'This book was updated by another user while you were editing. Close and reopen it to load the latest details.',
          409
        );
      }

      const categoryId =
        payload.categoryId !== undefined ? payload.categoryId || null : existing.categoryId;
      if (categoryId) {
        const category = await tx.category.findFirst({
          where: { id: categoryId, shopId },
        });
        if (!category) {
          throw new AppError('Selected category does not belong to your shop.', 400);
        }
      }

      if (parsedVariants) {
        const existingIds = parsedVariants.filter((v) => v.id).map((v) => v.id);
        await lockVariantsByIds(tx, shopId, existingIds);
      }

      await tx.book.update({
        where: { id: bookId },
        data: {
          title: payload.title !== undefined ? payload.title.trim() : existing.title,
          author: payload.author !== undefined ? payload.author?.trim() || null : existing.author,
          description:
            payload.description !== undefined ? payload.description?.trim() || null : existing.description,
          categoryId,
          ...(newCoverImagePath ? { coverImage: newCoverImagePath } : {}),
          ...(payload.removeCover === 'true' || payload.removeCover === true
            ? { coverImage: null }
            : {}),
          ...(payload.restore === true || payload.restore === 'true' ? { archivedAt: null } : {}),
        },
      });

      if (parsedVariants) {
        for (const v of parsedVariants) {
          if (v.id) {
            const existingVar = await tx.bookVariant.findFirst({
              where: { id: v.id, bookId, shopId },
            });
            if (!existingVar) {
              throw new AppError('Variant not found for this book.', 404);
            }

            const hasExplicitStock = v.stockQuantity !== undefined;
            const nextStock = hasExplicitStock ? v.stockQuantity : existingVar.stockQuantity;
            const diff = nextStock - existingVar.stockQuantity;

            await tx.bookVariant.update({
              where: { id: existingVar.id },
              data: {
                language: v.language,
                edition: v.edition?.trim() || null,
                isbn: v.isbn?.trim() || null,
                sku: v.sku?.trim() || null,
                sellingPrice: v.sellingPrice,
                purchaseCost: v.purchaseCost ?? null,
                ...(hasExplicitStock ? { stockQuantity: v.stockQuantity } : {}),
                lowStockThreshold: v.lowStockThreshold ?? 5,
              },
            });

            if (diff !== 0) {
              await tx.stockMovement.create({
                data: {
                  shopId,
                  variantId: existingVar.id,
                  performedByUserId: userId,
                  movementType: diff > 0 ? 'RESTOCK' : 'ADJUSTMENT',
                  quantity: diff,
                  previousQuantity: existingVar.stockQuantity,
                  newQuantity: nextStock,
                  notes: 'Updated via Edit Book form',
                },
              });
            }
          } else {
            const createdVar = await tx.bookVariant.create({
              data: {
                shopId,
                bookId,
                language: v.language,
                edition: v.edition?.trim() || null,
                isbn: v.isbn?.trim() || null,
                sku: v.sku?.trim() || null,
                sellingPrice: v.sellingPrice,
                purchaseCost: v.purchaseCost ?? null,
                stockQuantity: v.stockQuantity ?? 0,
                lowStockThreshold: v.lowStockThreshold ?? 5,
              },
            });

            await tx.stockMovement.create({
              data: {
                shopId,
                variantId: createdVar.id,
                performedByUserId: userId,
                movementType: 'INITIAL',
                quantity: v.stockQuantity ?? 0,
                previousQuantity: 0,
                newQuantity: v.stockQuantity ?? 0,
                notes: 'New language variant added',
              },
            });
          }
        }
      }

      const freshBook = await tx.book.findUnique({
        where: { id: bookId },
        include: {
          category: true,
          variants: {
            where: { isArchived: false },
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      return { updatedBook: freshBook, previousCoverImage: existing.coverImage };
    }, TX_OPTIONS)
  );

  const shouldRemovePrevious =
    previousCoverImage &&
    ((newCoverImagePath && previousCoverImage !== newCoverImagePath) ||
      payload.removeCover === 'true' ||
      payload.removeCover === true);
  if (shouldRemovePrevious) {
    removeUploadedFile(previousCoverImage);
  }

  return formatBook(updatedBook);
}

async function archiveBook(shopId, bookId) {
  await runWithRetry(() =>
    prisma.$transaction(async (tx) => {
      await lockBookById(tx, shopId, bookId);

      const existing = await tx.book.findFirst({
        where: { id: bookId, shopId },
        include: { variants: { select: { id: true } } },
      });

      if (!existing) {
        throw new AppError('Book not found.', 404);
      }

      await lockVariantsByIds(
        tx,
        shopId,
        existing.variants.map((v) => v.id)
      );

      // Soft archive: preserves all historical sales and sale_items intact
      await tx.book.update({
        where: { id: bookId },
        data: { archivedAt: new Date() },
      });
    }, TX_OPTIONS)
  );

  return { message: 'Book archived from active inventory. Historical sales records remain preserved.' };
}

async function addVariant(shopId, userId, bookId, variantPayload) {
  const book = await prisma.book.findFirst({
    where: { id: bookId, shopId, archivedAt: null },
  });

  if (!book) {
    throw new AppError('Book not found.', 404);
  }

  const created = await prisma.$transaction(async (tx) => {
    const variant = await tx.bookVariant.create({
      data: {
        shopId,
        bookId,
        language: variantPayload.language,
        edition: variantPayload.edition?.trim() || null,
        isbn: variantPayload.isbn?.trim() || null,
        sku: variantPayload.sku?.trim() || null,
        sellingPrice: variantPayload.sellingPrice,
        purchaseCost: variantPayload.purchaseCost ?? null,
        stockQuantity: variantPayload.stockQuantity,
        lowStockThreshold: variantPayload.lowStockThreshold ?? 5,
      },
    });

    await tx.stockMovement.create({
      data: {
        shopId,
        variantId: variant.id,
        performedByUserId: userId,
        movementType: 'INITIAL',
        quantity: variantPayload.stockQuantity,
        previousQuantity: 0,
        newQuantity: variantPayload.stockQuantity,
        notes: 'Added new language variant',
      },
    });

    return variant;
  });

  return formatVariant(created);
}

async function updateVariant(shopId, variantId, payload) {
  const existing = await prisma.bookVariant.findFirst({
    where: { id: variantId, shopId },
  });

  if (!existing) {
    throw new AppError('Book variant not found.', 404);
  }

  const updated = await prisma.bookVariant.update({
    where: { id: variantId },
    data: {
      ...(payload.language !== undefined ? { language: payload.language } : {}),
      ...(payload.edition !== undefined ? { edition: payload.edition?.trim() || null } : {}),
      ...(payload.isbn !== undefined ? { isbn: payload.isbn?.trim() || null } : {}),
      ...(payload.sku !== undefined ? { sku: payload.sku?.trim() || null } : {}),
      ...(payload.sellingPrice !== undefined ? { sellingPrice: payload.sellingPrice } : {}),
      ...(payload.purchaseCost !== undefined ? { purchaseCost: payload.purchaseCost } : {}),
      ...(payload.lowStockThreshold !== undefined ? { lowStockThreshold: payload.lowStockThreshold } : {}),
      ...(payload.isArchived !== undefined ? { isArchived: payload.isArchived } : {}),
    },
  });

  return formatVariant(updated);
}

async function updateVariantStock(shopId, userId, variantId, { mode, quantity, notes }) {
  const result = await runWithRetry(() =>
    prisma.$transaction(async (tx) => {
      // Lock variant row BEFORE reading stockQuantity so concurrent restocks & sales serialize cleanly
      await lockVariantsByIds(tx, shopId, [variantId]);

      const variant = await tx.bookVariant.findFirst({
        where: { id: variantId, shopId },
        include: { book: { select: { title: true, archivedAt: true } } },
      });

      if (!variant) {
        throw new AppError('Book variant not found.', 404);
      }

      if (variant.isArchived || variant.book?.archivedAt) {
        throw new AppError('Cannot update stock for an archived book.', 400);
      }

      const previousQuantity = variant.stockQuantity;
      let newQuantity = previousQuantity;
      let movementType = 'ADJUSTMENT';

      if (mode === 'add') {
        newQuantity = previousQuantity + quantity;
        movementType = 'RESTOCK';
      } else if (mode === 'subtract') {
        newQuantity = previousQuantity - quantity;
        if (newQuantity < 0) {
          throw new AppError(
            `Cannot subtract ${quantity} copies. Only ${previousQuantity} copies available.`,
            400
          );
        }
        movementType = 'ADJUSTMENT';
      } else if (mode === 'set') {
        newQuantity = quantity;
        movementType = newQuantity > previousQuantity ? 'RESTOCK' : 'ADJUSTMENT';
      }

      const delta = newQuantity - previousQuantity;

      const updated = await tx.bookVariant.update({
        where: { id: variantId },
        data: { stockQuantity: newQuantity },
      });

      if (delta !== 0) {
        await tx.stockMovement.create({
          data: {
            shopId,
            variantId,
            performedByUserId: userId,
            movementType,
            quantity: delta,
            previousQuantity,
            newQuantity,
            notes:
              notes?.trim() ||
              (mode === 'add'
                ? `Added ${quantity} copies to stock`
                : mode === 'subtract'
                ? `Removed ${quantity} copies from stock`
                : `Stock set to ${newQuantity}`),
          },
        });
      }

      return updated;
    }, TX_OPTIONS)
  );

  return formatVariant(result);
}

async function getVariantStockMovements(shopId, variantId) {
  const variant = await prisma.bookVariant.findFirst({
    where: { id: variantId, shopId },
    include: { book: { select: { id: true, title: true } } },
  });

  if (!variant) {
    throw new AppError('Book variant not found.', 404);
  }

  const movements = await prisma.stockMovement.findMany({
    where: { shopId, variantId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return {
    variant: formatVariant(variant),
    book: variant.book,
    movements,
  };
}

module.exports = {
  listBooks,
  getBookById,
  createBook,
  updateBook,
  archiveBook,
  addVariant,
  updateVariant,
  updateVariantStock,
  getVariantStockMovements,
};
