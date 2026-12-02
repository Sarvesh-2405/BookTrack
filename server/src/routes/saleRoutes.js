const express = require('express');
const saleController = require('../controllers/saleController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createSaleSchema,
  cancelSaleSchema,
  returnSaleSchema,
} = require('../validators/saleValidator');
const { voiceParseSchema } = require('../validators/voiceValidator');

const router = express.Router();

router.use(authenticate);

router.post('/voice-parse', validate(voiceParseSchema), saleController.parseVoice);
router.post('/', validate(createSaleSchema), saleController.create);
router.get('/', saleController.list);
router.get('/:id', saleController.getOne);
router.post('/:id/cancel', validate(cancelSaleSchema), saleController.cancel);
router.post('/:id/return', validate(returnSaleSchema), saleController.returnItems);

module.exports = router;
