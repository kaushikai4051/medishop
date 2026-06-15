const router = require('express').Router();
const ctrl = require('../controllers/reportController');

router.get('/dashboard', ctrl.dashboard);
router.get('/sales', ctrl.sales);
router.get('/expiry', ctrl.expiry);
router.get('/low-stock', ctrl.lowStock);
router.get('/stock-valuation', ctrl.stockValuation);

module.exports = router;
