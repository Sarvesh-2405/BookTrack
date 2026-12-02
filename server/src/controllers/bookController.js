const bookService = require('../services/bookService');
const { optimizeAndSaveCover } = require('../middleware/upload');

async function listBooks(req, res, next) {
  try {
    const data = await bookService.listBooks(req.shopId, req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getBook(req, res, next) {
  try {
    const data = await bookService.getBookById(req.shopId, req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createBook(req, res, next) {
  try {
    const coverPath = req.file ? await optimizeAndSaveCover(req.file) : null;
    const data = await bookService.createBook(req.shopId, req.user.id, req.body, coverPath);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function updateBook(req, res, next) {
  try {
    const coverPath = req.file ? await optimizeAndSaveCover(req.file) : null;
    const data = await bookService.updateBook(
      req.shopId,
      req.user.id,
      req.params.id,
      req.body,
      coverPath
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function archiveBook(req, res, next) {
  try {
    const data = await bookService.archiveBook(req.shopId, req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function addVariant(req, res, next) {
  try {
    const data = await bookService.addVariant(req.shopId, req.user.id, req.params.id, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function updateVariant(req, res, next) {
  try {
    const data = await bookService.updateVariant(req.shopId, req.params.id, req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function updateVariantStock(req, res, next) {
  try {
    const data = await bookService.updateVariantStock(
      req.shopId,
      req.user.id,
      req.params.id,
      req.body
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getVariantMovements(req, res, next) {
  try {
    const data = await bookService.getVariantStockMovements(req.shopId, req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listBooks,
  getBook,
  createBook,
  updateBook,
  archiveBook,
  addVariant,
  updateVariant,
  updateVariantStock,
  getVariantMovements,
};
