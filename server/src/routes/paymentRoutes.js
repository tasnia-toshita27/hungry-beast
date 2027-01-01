const express = require('express');
const paymentController = require('../controllers/paymentController');
const { protect, allowRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/demo/process', protect, allowRoles('customer'), paymentController.processDemoPayment);
router.post('/sslcommerz/init', protect, allowRoles('customer'), paymentController.initSslCommerz);
router.post('/sslcommerz/otp/send', protect, allowRoles('customer'), paymentController.sendOtp);
router.post('/sslcommerz/otp/verify', protect, allowRoles('customer'), paymentController.verifyOtp);
router.post(
  '/sslcommerz/process',
  protect,
  allowRoles('customer'),
  paymentController.processSslCommerz
);
router.post('/sslcommerz/callback/:statusType', paymentController.sslCommerzCallback);

module.exports = router;
