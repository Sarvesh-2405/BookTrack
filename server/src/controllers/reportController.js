const reportService = require('../services/reportService');

async function salesReport(req, res, next) {
  try {
    const data = await reportService.getSalesReport(req.shopId, req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function inventoryReport(req, res, next) {
  try {
    const data = await reportService.getInventoryReport(req.shopId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function exportExcel(req, res, next) {
  try {
    const { workbook, filename } = await reportService.generateExcelWorkbook(req.shop, req.query);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
}

module.exports = { salesReport, inventoryReport, exportExcel };
