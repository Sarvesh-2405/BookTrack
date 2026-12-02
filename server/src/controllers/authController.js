const authService = require('../services/authService');

async function register(req, res, next) {
  try {
    const data = await authService.registerSeller(req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const data = await authService.loginSeller(req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  res.json({
    success: true,
    data: {
      user: req.user,
      shop: {
        id: req.shop.id,
        shopName: req.shop.shopName,
        contactNumber: req.shop.contactNumber,
        address: req.shop.address,
        currency: req.shop.currency,
        defaultLowStockThreshold: req.shop.defaultLowStockThreshold,
        role: req.shopRole,
      },
    },
  });
}

async function forgotPassword(req, res, next) {
  try {
    const data = await authService.requestPasswordReset(req.body.email);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const data = await authService.resetPassword(req.body.token, req.body.newPassword);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  me,
  forgotPassword,
  resetPassword,
};
