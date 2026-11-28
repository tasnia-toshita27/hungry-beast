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

module.exports = { processDemoPayment };
