const express = require('express');
const bookController = require('../controllers/bookController');
const { authenticate } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const validate = require('../middleware/validate');
const { variantInputSchema } = require('../validators/bookValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', bookController.listBooks);
router.post('/', upload.single('coverImage'), bookController.createBook);
router.get('/:id', bookController.getBook);
router.put('/:id', upload.single('coverImage'), bookController.updateBook);
router.delete('/:id', bookController.archiveBook);
router.post('/:id/variants', validate(variantInputSchema), bookController.addVariant);

module.exports = router;
