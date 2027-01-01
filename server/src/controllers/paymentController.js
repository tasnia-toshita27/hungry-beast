const env = require('../config/env');
const paymentService = require('../services/paymentService');

async function processDemoPayment(req, res, next) {
  try {
    const { orderId, method = 'demo_card', outcome = 'success' } = req.body;
    if (!orderId) {
      return res.status(400).json({ message: 'orderId is required.' });
    }
    const result = await paymentService.processPayment({
      orderId,
      customerId: req.user._id,
      method,
      outcome,
    });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

async function initSslCommerz(req, res, next) {
  try {
    const { orderId } = req.body;
    if (!orderId) {
      return res.status(400).json({ message: 'orderId is required.' });
    }
    const result = await paymentService.initSslCommerzHostedSession({
      orderId,
      customerId: req.user._id,
      customerEmail: req.user.email,
    });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

async function sendOtp(req, res, next) {
  try {
    const { orderId, method, mobileNumber } = req.body;
    if (!orderId) {
      return res.status(400).json({ message: 'orderId is required.' });
    }
    const result = await paymentService.sendMobileOtp({
      orderId,
      customerId: req.user._id,
      method,
      mobileNumber,
    });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

async function verifyOtp(req, res, next) {
  try {
    const { orderId, method, mobileNumber, otp } = req.body;
    if (!orderId) {
      return res.status(400).json({ message: 'orderId is required.' });
    }
    const result = await paymentService.verifyMobileOtp({
      orderId,
      customerId: req.user._id,
      method,
      mobileNumber,
      otp,
    });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

async function processSslCommerz(req, res, next) {
  try {
    const { orderId, method, outcome = 'success', mobileNumber, otp, pin, cardDetails } = req.body;
    if (!orderId) {
      return res.status(400).json({ message: 'orderId is required.' });
    }
    const result = await paymentService.processSslCommerzSandbox({
      orderId,
      customerId: req.user._id,
      method,
      outcome,
      mobileNumber,
      otp,
      pin,
      cardDetails,
    });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

async function sslCommerzCallback(req, res) {
  const { statusType } = req.params;
  const orderId = req.query.orderId || req.body?.value_a;
  const tranId = req.query.tranId || req.body?.tran_id;
  const valId = req.body?.val_id || '';

  try {
    await paymentService.handleSslCommerzCallback({
      orderId,
      tranId,
      valId,
      status: statusType === 'success' ? 'paid' : 'failed',
    });
  } catch {
    // redirect customer back cleanly even if callback failed
  }

  return res.redirect(`${env.clientUrl}/checkout/pay/${orderId}?status=${statusType}`);
}

module.exports = {
  processDemoPayment,
  initSslCommerz,
  sendOtp,
  verifyOtp,
  processSslCommerz,
  sslCommerzCallback,
};
