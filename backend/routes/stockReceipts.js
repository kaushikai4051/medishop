const router = require('express').Router();
const ctrl = require('../controllers/stockReceiptController');

router.get('/', ctrl.list);
router.post('/', ctrl.create);
router.get('/:id', ctrl.get);

module.exports = router;
