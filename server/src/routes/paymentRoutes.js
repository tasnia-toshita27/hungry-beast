const express = require('express');
const paymentController = require('../controllers/paymentController');
const { protect, allowRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/demo/process', protect, allowRoles('customer'), paymentController.processDemoPayment);

module.exports = router;
