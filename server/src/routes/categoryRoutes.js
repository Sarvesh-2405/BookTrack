const express = require('express');
const categoryController = require('../controllers/categoryController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { categorySchema } = require('../validators/categoryValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', categoryController.list);
router.post('/', validate(categorySchema), categoryController.create);
router.put('/:id', validate(categorySchema), categoryController.update);
router.delete('/:id', categoryController.remove);

module.exports = router;
