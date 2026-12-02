const express = require('express');
const bookController = require('../controllers/bookController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { updateVariantSchema, stockUpdateSchema } = require('../validators/bookValidator');

const router = express.Router();

router.use(authenticate);

router.put('/:id', validate(updateVariantSchema), bookController.updateVariant);
router.patch('/:id/stock', validate(stockUpdateSchema), bookController.updateVariantStock);
router.get('/:id/movements', bookController.getVariantMovements);

module.exports = router;
