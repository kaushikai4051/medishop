const router = require('express').Router();
const ctrl = require('../controllers/invoiceController');

router.get('/today', ctrl.todaySummary);
router.get('/', ctrl.list);
router.post('/', ctrl.create);
router.get('/:id', ctrl.get);
router.get('/:id/pdf', ctrl.getPDF);
router.put('/:id/cancel', ctrl.cancel);

module.exports = router;
