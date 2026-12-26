const crypto = require('crypto');
const env = require('../config/env');
const orderRepository = require('../repositories/orderRepository');
const paymentRepository = require('../repositories/paymentRepository');
const realtimeService = require('./realtimeService');

const ALLOWED_METHODS = ['demo_card', 'demo_wallet', 'cod'];

const demoProvider = {
  name: 'demo',
  async process({ order, method, outcome }) {
    const normalizedOutcome = outcome === 'failure' ? 'failed' : 'paid';
    const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const transactionRef = `DEMO-${order.orderNumber}-${randomSuffix}`;

    return {
      provider: 'demo',
      method,
      status: normalizedOutcome,
      transactionRef,
      message:
        normalizedOutcome === 'paid'
          ? 'Demo payment completed successfully. Your order has been sent to the restaurant.'
          : 'Demo payment failed. You can retry with another method.',
    };
  },
};

const providers = {
  demo: demoProvider,
};

function getProvider() {
  const providerKey = (env.paymentProvider || 'demo').toLowerCase();
  const provider = providers[providerKey];
  if (!provider) {
    throw new Error(`Unsupported PAYMENT_PROVIDER: ${providerKey}`);
  }
  return provider;
}

async function processPayment({ orderId, customerId, method = 'demo_card', outcome = 'success' }) {
  if (!ALLOWED_METHODS.includes(method)) {
    const err = new Error('Invalid payment method selected.');
    err.statusCode = 400;
    throw err;
  }

  const order = await orderRepository.findById(orderId);
  if (!order) {
    const err = new Error('Order not found.');
    err.statusCode = 404;
    throw err;
  }

  if (order.customerId !== customerId) {
    const err = new Error('You are not authorized to pay for this order.');
    err.statusCode = 403;
    throw err;
  }

  if (order.paymentStatus === 'paid') {
    const err = new Error('This order has already been paid.');
    err.statusCode = 400;
    throw err;
  }

  const provider = getProvider();
  const result = await provider.process({ order, method, outcome });

  const payment = await paymentRepository.create({
    orderId: order._id,
    customerId,
    provider: result.provider,
    method: result.method,
    amount: order.totalAmount,
    currency: 'BDT',
    status: result.status,
    transactionRef: result.transactionRef,
  });

  const updatedOrder = await orderRepository.update(order._id, (target) => {
    target.paymentStatus = result.status;
    target.paymentMethod = result.method;
    target.latestTransactionRef = result.transactionRef;
    if (result.status === 'paid') {
      target.statusHistory.push({
        status: target.status,
        timestamp: new Date().toISOString(),
        note: `Payment confirmed (${result.transactionRef}). Sent to restaurant.`,
      });
    }
  });

  if (result.status === 'paid') {
    realtimeService.broadcast('order_created', { order: updatedOrder });
    realtimeService.broadcast('order_updated', { order: updatedOrder });
  }

  return {
    payment,
    order: updatedOrder,
    message: result.message,
  };
}

module.exports = {
  processPayment,
  ALLOWED_METHODS,
};
