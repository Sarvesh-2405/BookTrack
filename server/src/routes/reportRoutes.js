const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/sales', reportController.salesReport);
router.get('/inventory', reportController.inventoryReport);
router.get('/export', reportController.exportExcel);

module.exports = router;
