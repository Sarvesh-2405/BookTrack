const express = require('express');
const settingsController = require('../controllers/settingsController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { updateSettingsSchema } = require('../validators/settingsValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', settingsController.get);
router.put('/', validate(updateSettingsSchema), settingsController.update);

module.exports = router;
