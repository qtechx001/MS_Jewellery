const express = require('express');
const requireAdmin = require('../middleware/requireAdmin');
const {
  getLoanTerms,
  putLoanTerms
} = require('../controllers/loanTermsController');

const router = express.Router();

router.use(requireAdmin);
router.get('/', getLoanTerms);
router.put('/', putLoanTerms);

module.exports = router;
