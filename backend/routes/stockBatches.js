const router = require('express').Router();
const ctrl = require('../controllers/stockBatchController');

router.get('/:id', ctrl.get);
router.put('/:id', ctrl.update);

module.exports = router;
