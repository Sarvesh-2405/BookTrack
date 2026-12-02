const dashboardService = require('../services/dashboardService');

async function summary(req, res, next) {
  try {
    const data = await dashboardService.getDashboardSummary(req.shopId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function salesChart(req, res, next) {
  try {
    const data = await dashboardService.getSalesChart(req.shopId, req.query.range);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = { summary, salesChart };
