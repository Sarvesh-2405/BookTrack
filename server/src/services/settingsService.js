const bcrypt = require('bcrypt');
const prisma = require('../config/prisma');
const { AppError } = require('../utils/constants');

async function getSettings(userId, shopId) {
  const [user, shop] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, createdAt: true },
    }),
    prisma.shop.findUnique({
      where: { id: shopId },
    }),
  ]);

  if (!user || !shop) {
    throw new AppError('Settings not found.', 404);
  }

  return {
    user,
    shop: {
      id: shop.id,
      shopName: shop.shopName,
      contactNumber: shop.contactNumber,
      address: shop.address,
      currency: shop.currency,
      defaultLowStockThreshold: shop.defaultLowStockThreshold,
      createdAt: shop.createdAt,
    },
  };
}

async function updateSettings(userId, shopId, payload) {
  if (payload.newPassword) {
    if (!payload.currentPassword) {
      throw new AppError('Current password is required to set a new password.', 400);
    }

    const userRecord = await prisma.user.findUnique({ where: { id: userId } });
    const matches = await bcrypt.compare(payload.currentPassword, userRecord.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect.', 400);
    }
  }

  await prisma.$transaction(async (tx) => {
    const userUpdates = {};
    if (payload.sellerName !== undefined) userUpdates.name = payload.sellerName;
    if (payload.newPassword) {
      userUpdates.passwordHash = await bcrypt.hash(payload.newPassword, 10);
    }

    if (Object.keys(userUpdates).length > 0) {
      await tx.user.update({
        where: { id: userId },
        data: userUpdates,
      });
    }

    const shopUpdates = {};
    if (payload.shopName !== undefined) shopUpdates.shopName = payload.shopName;
    if (payload.contactNumber !== undefined) shopUpdates.contactNumber = payload.contactNumber || null;
    if (payload.address !== undefined) shopUpdates.address = payload.address || null;
    if (payload.currency !== undefined) shopUpdates.currency = payload.currency;
    if (payload.defaultLowStockThreshold !== undefined) {
      shopUpdates.defaultLowStockThreshold = payload.defaultLowStockThreshold;
    }

    if (Object.keys(shopUpdates).length > 0) {
      await tx.shop.update({
        where: { id: shopId },
        data: shopUpdates,
      });
    }
  });

  return getSettings(userId, shopId);
}

module.exports = {
  getSettings,
  updateSettings,
};
