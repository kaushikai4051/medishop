const router = require('express').Router();
const ctrl = require('../controllers/purchaseOrderController');

router.get('/', ctrl.list);
router.post('/', ctrl.create);
router.get('/:id', ctrl.get);
router.put('/:id', ctrl.update);
router.post('/:id/receive', ctrl.receiveStock);
router.delete('/:id', ctrl.cancel);

module.exports = router;
