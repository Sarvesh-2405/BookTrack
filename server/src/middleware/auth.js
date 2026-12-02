const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const { AppError } = require('../utils/constants');

/**
 * Verifies the JWT and resolves the authenticated user and their authorized shop.
 * Never trusts any shopId supplied by the client.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required. Please log in.', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Invalid authentication token.', 401);
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch (err) {
      throw new AppError('Your session has expired. Please log in again.', 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new AppError('Account no longer exists.', 401);
    }

    const membership = await prisma.shopMember.findFirst({
      where: {
        userId: user.id,
        isActive: true,
      },
      include: {
        shop: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    if (!membership || !membership.shop) {
      throw new AppError('No active shop membership found for this user.', 403);
    }

    req.user = user;
    req.shop = membership.shop;
    req.shopId = membership.shop.id;
    req.shopRole = membership.role;

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Role-based authorization middleware ready for multi-staff shop accounts.
 */
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.shopRole || !allowedRoles.includes(req.shopRole)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    return next();
  };
}

module.exports = {
  authenticate,
  authorizeRoles,
};
