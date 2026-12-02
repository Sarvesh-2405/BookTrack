const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const env = require('../config/env');
const { AppError, DEFAULT_CATEGORIES } = require('../utils/constants');

function signToken(user) {
  return jwt.sign({ userId: user.id }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function sanitizeAuthPayload(user, shop, role, token) {
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    },
    shop: {
      id: shop.id,
      shopName: shop.shopName,
      contactNumber: shop.contactNumber,
      address: shop.address,
      currency: shop.currency,
      defaultLowStockThreshold: shop.defaultLowStockThreshold,
      role,
    },
  };
}

async function registerSeller(input) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
      },
    });

    const shop = await tx.shop.create({
      data: {
        ownerUserId: user.id,
        shopName: input.shopName,
        contactNumber: input.contactNumber || null,
        address: input.address || null,
        currency: 'INR',
        defaultLowStockThreshold: 5,
      },
    });

    const membership = await tx.shopMember.create({
      data: {
        shopId: shop.id,
        userId: user.id,
        role: 'OWNER',
        isActive: true,
      },
    });

    await tx.category.createMany({
      data: DEFAULT_CATEGORIES.map((name) => ({
        shopId: shop.id,
        name,
      })),
    });

    return { user, shop, membership };
  });

  const token = signToken(result.user);
  return sanitizeAuthPayload(result.user, result.shop, result.membership.role, token);
}

async function loginSeller(input) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const passwordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const membership = await prisma.shopMember.findFirst({
    where: {
      userId: user.id,
      isActive: true,
    },
    include: { shop: true },
    orderBy: { createdAt: 'asc' },
  });

  if (!membership || !membership.shop) {
    throw new AppError('No active shop associated with this account.', 403);
  }

  const token = signToken(user);
  return sanitizeAuthPayload(user, membership.shop, membership.role, token);
}

async function requestPasswordReset(email) {
  const user = await prisma.user.findUnique({ where: { email } });

  // Always return a safe message; in development also surface a reset token for local testing if requested.
  if (!user) {
    return {
      message: 'If an account matches that email, password reset instructions have been prepared.',
    };
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: expiresAt,
    },
  });

  return {
    message: 'If an account matches that email, password reset instructions have been prepared.',
    ...(env.nodeEnv !== 'production' ? { devResetToken: rawToken } : {}),
  };
}

async function resetPassword(token, newPassword) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const user = await prisma.user.findFirst({
    where: {
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: { gt: new Date() },
    },
  });

  if (!user) {
    throw new AppError('Reset token is invalid or has expired.', 400);
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
    },
  });

  return { message: 'Password updated successfully. You can now log in.' };
}

module.exports = {
  registerSeller,
  loginSeller,
  requestPasswordReset,
  resetPassword,
};
