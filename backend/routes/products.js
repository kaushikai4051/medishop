const router = require('express').Router();
const ctrl = require('../controllers/productController');

router.get('/low-stock', ctrl.lowStock);
router.get('/near-expiry', ctrl.nearExpiry);
router.get('/expired', ctrl.expired);
router.get('/', ctrl.list);
router.post('/', ctrl.create);
router.get('/:id', ctrl.get);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);
router.get('/:id/batches', ctrl.getBatches);

module.exports = router;
