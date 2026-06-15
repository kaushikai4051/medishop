const router = require('express').Router();
const ctrl = require('../controllers/settingsController');

router.get('/', ctrl.getAll);
router.put('/', ctrl.update);

module.exports = router;
