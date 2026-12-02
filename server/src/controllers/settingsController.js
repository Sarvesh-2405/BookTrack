const settingsService = require('../services/settingsService');

async function get(req, res, next) {
  try {
    const data = await settingsService.getSettings(req.user.id, req.shopId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const data = await settingsService.updateSettings(req.user.id, req.shopId, req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = { get, update };
