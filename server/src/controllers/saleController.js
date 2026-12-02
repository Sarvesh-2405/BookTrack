const saleService = require('../services/saleService');
const voiceService = require('../services/voiceService');

async function create(req, res, next) {
  try {
    const sale = await saleService.createSale(req.shopId, req.user.id, req.body);
    res.status(201).json({ success: true, data: sale });
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const data = await saleService.listSales(req.shopId, req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const sale = await saleService.getSaleById(req.shopId, req.params.id);
    res.json({ success: true, data: sale });
  } catch (err) {
    next(err);
  }
}

async function cancel(req, res, next) {
  try {
    const sale = await saleService.cancelSale(req.shopId, req.user.id, req.params.id, req.body.reason);
    res.json({ success: true, data: sale });
  } catch (err) {
    next(err);
  }
}

async function returnItems(req, res, next) {
  try {
    const sale = await saleService.returnSaleItems(req.shopId, req.user.id, req.params.id, req.body);
    res.json({ success: true, data: sale });
  } catch (err) {
    next(err);
  }
}

async function parseVoice(req, res, next) {
  try {
    const result = await voiceService.matchVoiceCommand(
      req.shopId,
      req.body.transcript,
      req.body.cartQuantities
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

module.exports = { create, list, getOne, cancel, returnItems, parseVoice };
