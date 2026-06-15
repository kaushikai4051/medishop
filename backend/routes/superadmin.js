const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const requireSuperAdmin = require('../middleware/requireSuperAdmin');
const sa = require('../controllers/superAdminController');
const sub = require('../controllers/subscriptionController');

router.use(authenticate, requireSuperAdmin);

// Dashboard
router.get('/dashboard', sa.getDashboard);
router.get('/expiring-soon', sa.getExpiringSoon);

// Plans
router.get('/plans', sa.listPlans);

// Companies
router.get('/companies', sa.listCompanies);
router.post('/companies', sa.createCompany);
router.get('/companies/:id', sa.getCompany);
router.put('/companies/:id', sa.updateCompany);
router.put('/companies/:id/suspend', sa.suspendCompany);
router.put('/companies/:id/activate', sa.activateCompany);

// Subscriptions
router.get('/companies/:id/subscriptions', sub.listSubscriptions);
router.post('/companies/:id/subscriptions', sub.addSubscription);
router.put('/subscriptions/:subId/cancel', sub.cancelSubscription);

module.exports = router;
