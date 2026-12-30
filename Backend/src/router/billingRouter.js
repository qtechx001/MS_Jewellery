const express = require('express');
const {
  getBillingFollowUps,
  getBillingCustomer,
  getBillingCustomers,
  getBillings,
  getBillingPaymentHistory,
  patchBillingFollowUp,
  postBilling,
  postBillingCustomersImport,
  postBillingFollowUp,
  postBillingPayment,
  putBilling,
  removeBilling
} = require('../controllers/billingController');
const requireAdmin = require('../middleware/requireAdmin');

const router = express.Router();

router.use(requireAdmin);
router.get('/customers/lookup', getBillingCustomer);
router.get('/customers', getBillingCustomers);
router.post('/customers/import', postBillingCustomersImport);
router.get('/', getBillings);
router.post('/', postBilling);
router.get('/:id/payments', getBillingPaymentHistory);
router.get('/:id/follow-ups', getBillingFollowUps);
router.post('/:id/follow-ups', postBillingFollowUp);
router.patch('/:id/follow-ups/:followUpId', patchBillingFollowUp);
router.post('/:id/payments', postBillingPayment);
router.put('/:id', putBilling);
router.delete('/:id', removeBilling);

module.exports = router;
