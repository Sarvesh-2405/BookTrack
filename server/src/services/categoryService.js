const prisma = require('../config/prisma');
const { AppError } = require('../utils/constants');

async function listCategories(shopId) {
  return prisma.category.findMany({
    where: { shopId },
    include: {
      _count: {
        select: {
          books: {
            where: { archivedAt: null },
          },
        },
      },
    },
    orderBy: { name: 'asc' },
  });
}

async function createCategory(shopId, name) {
  const existing = await prisma.category.findFirst({
    where: {
      shopId,
      name: { equals: name, mode: 'insensitive' },
    },
  });

  if (existing) {
    throw new AppError('A category with this name already exists.', 409);
  }

  return prisma.category.create({
    data: { shopId, name },
  });
}

async function updateCategory(shopId, categoryId, name) {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, shopId },
  });

  if (!category) {
    throw new AppError('Category not found.', 404);
  }

  const duplicate = await prisma.category.findFirst({
    where: {
      shopId,
      name: { equals: name, mode: 'insensitive' },
      NOT: { id: categoryId },
    },
  });

  if (duplicate) {
    throw new AppError('Another category with this name already exists.', 409);
  }

  return prisma.category.update({
    where: { id: categoryId },
    data: { name },
  });
}

async function deleteCategory(shopId, categoryId) {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, shopId },
  });

  if (!category) {
    throw new AppError('Category not found.', 404);
  }

  await prisma.category.delete({
    where: { id: categoryId },
  });

  return { message: 'Category deleted successfully.' };
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
