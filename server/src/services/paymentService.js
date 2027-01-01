const crypto = require('crypto');
const env = require('../config/env');
const orderRepository = require('../repositories/orderRepository');
const paymentRepository = require('../repositories/paymentRepository');
const realtimeService = require('./realtimeService');

const ALLOWED_METHODS = ['bkash', 'nagad', 'card', 'cod', 'demo_card', 'demo_wallet'];
const MOBILE_METHODS = new Set(['bkash', 'nagad']);

// Short-lived sandbox OTP store (5 min TTL)
const otpSessions = new Map();

function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 7) return digits;
  return `${digits.slice(0, 3)}****${digits.slice(-4)}`;
}

function maskCard(cardNumber) {
  const digits = String(cardNumber || '').replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `**** **** **** ${digits.slice(-4)}`;
}

async function getAuthorizedUnpaidOrder(orderId, customerId) {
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
  return order;
}

async function sendMobileOtp({ orderId, customerId, method, mobileNumber }) {
  if (!MOBILE_METHODS.has(method)) {
    const err = new Error('OTP is only required for bKash or Nagad mobile banking.');
    err.statusCode = 400;
    throw err;
  }

  await getAuthorizedUnpaidOrder(orderId, customerId);

  const digits = String(mobileNumber || '').replace(/\D/g, '');
  if (!/^01[3-9]\d{8}$/.test(digits)) {
    const err = new Error('Enter a valid 11-digit Bangladeshi mobile number (e.g. 01711000101).');
    err.statusCode = 400;
    throw err;
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const key = `${orderId}:${customerId}:${method}`;
  otpSessions.set(key, {
    otp,
    mobileNumber: digits,
    verified: false,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });

  return {
    sent: true,
    method,
    maskedNumber: maskPhone(digits),
    expiresInSeconds: 300,
    // Surfaced only because this is a sandbox test gateway with no real SMS billing
    sandboxOtp: otp,
    message: `6-digit OTP sent to ${maskPhone(digits)}.`,
  };
}

async function verifyMobileOtp({ orderId, customerId, method, mobileNumber, otp }) {
  await getAuthorizedUnpaidOrder(orderId, customerId);

  const key = `${orderId}:${customerId}:${method}`;
  const session = otpSessions.get(key);
  if (!session) {
    const err = new Error('No active OTP found. Please request a new OTP.');
    err.statusCode = 400;
    throw err;
  }

  if (Date.now() > session.expiresAt) {
    otpSessions.delete(key);
    const err = new Error('OTP has expired. Please request a new 6-digit code.');
    err.statusCode = 400;
    throw err;
  }

  const digits = String(mobileNumber || '').replace(/\D/g, '');
  if (digits !== session.mobileNumber) {
    const err = new Error('Mobile number does not match the OTP request.');
    err.statusCode = 400;
    throw err;
  }

  if (String(otp || '').trim() !== session.otp) {
    const err = new Error('Invalid 6-digit OTP code. Please check and try again.');
    err.statusCode = 400;
    throw err;
  }

  session.verified = true;
  otpSessions.set(key, session);

  return {
    verified: true,
    maskedNumber: maskPhone(digits),
    message: 'OTP verified. Enter your PIN to confirm payment.',
  };
}

async function initSslCommerzHostedSession({ orderId, customerId, customerEmail }) {
  const order = await getAuthorizedUnpaidOrder(orderId, customerId);

  // If real SSLCommerz Sandbox credentials are present in .env, initialize the official sandbox API
  if (env.sslcommerzStoreId && env.sslcommerzStorePasswd) {
    const endpoint = env.sslcommerzIsLive
      ? 'https://securepay.sslcommerz.com/gwprocess/v4/api.php'
      : 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php';

    const tranId = `SSLCZ-${order.orderNumber}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const body = new URLSearchParams({
      store_id: env.sslcommerzStoreId,
      store_passwd: env.sslcommerzStorePasswd,
      total_amount: String(order.totalAmount),
      currency: 'BDT',
      tran_id: tranId,
      success_url: `${env.serverUrl}/api/payments/sslcommerz/callback/success?orderId=${order._id}&tranId=${tranId}`,
      fail_url: `${env.serverUrl}/api/payments/sslcommerz/callback/fail?orderId=${order._id}&tranId=${tranId}`,
      cancel_url: `${env.serverUrl}/api/payments/sslcommerz/callback/cancel?orderId=${order._id}&tranId=${tranId}`,
      shipping_method: 'Courier',
      product_name: order.items.map((i) => i.name).join(', ').slice(0, 120),
      product_category: 'Food Delivery',
      product_profile: 'general',
      cus_name: order.deliveryAddress.fullName,
      cus_email: customerEmail || 'customer@hungrybeast.local',
      cus_add1: order.deliveryAddress.street,
      cus_city: order.deliveryAddress.city,
      cus_country: 'Bangladesh',
      cus_phone: order.deliveryAddress.phone,
      ship_name: order.deliveryAddress.fullName,
      ship_add1: order.deliveryAddress.street,
      ship_city: order.deliveryAddress.city,
      ship_postcode: '1209',
      ship_country: 'Bangladesh',
    });

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const data = await response.json();

    if (data?.status === 'SUCCESS' && data?.GatewayPageURL) {
      return {
        mode: 'hosted_redirect',
        gatewayUrl: data.GatewayPageURL,
        tranId,
      };
    }
  }

  return {
    mode: 'embedded_sandbox',
    provider: 'sslcommerz_sandbox',
    orderId: order._id,
    orderNumber: order.orderNumber,
    amount: order.totalAmount,
    currency: 'BDT',
  };
}

async function finalizeOrderPayment({
  order,
  customerId,
  provider,
  method,
  accountMasked = '',
  status,
  transactionRef,
  valId = '',
}) {
  const payment = await paymentRepository.create({
    orderId: order._id,
    customerId,
    provider,
    method,
    accountMasked,
    amount: order.totalAmount,
    currency: 'BDT',
    status,
    transactionRef,
    valId,
  });

  const updatedOrder = await orderRepository.update(order._id, (target) => {
    target.paymentStatus = status === 'paid' ? 'paid' : 'failed';
    target.paymentMethod = method;
    target.latestTransactionRef = transactionRef;
    if (status === 'paid') {
      target.statusHistory.push({
        status: target.status,
        timestamp: new Date().toISOString(),
        note: `Payment confirmed via ${method.toUpperCase()} (${transactionRef}). Sent to restaurant.`,
      });
    }
  });

  if (status === 'paid') {
    realtimeService.broadcast('order_created', { order: updatedOrder });
    realtimeService.broadcast('order_updated', { order: updatedOrder });
  }

  return {
    payment,
    order: updatedOrder,
    message:
      status === 'paid'
        ? `Payment completed via ${method.toUpperCase()}. Your order has been sent to the restaurant.`
        : 'Payment declined or failed. Please try again or choose another method.',
  };
}

async function processSslCommerzSandbox({
  orderId,
  customerId,
  method,
  outcome = 'success',
  mobileNumber = '',
  otp = '',
  pin = '',
  cardDetails = null,
}) {
  if (!ALLOWED_METHODS.includes(method)) {
    const err = new Error('Invalid payment method selected.');
    err.statusCode = 400;
    throw err;
  }

  const order = await getAuthorizedUnpaidOrder(orderId, customerId);
  let accountMasked = '';

  if (MOBILE_METHODS.has(method)) {
    const key = `${orderId}:${customerId}:${method}`;
    const session = otpSessions.get(key);
    const digits = String(mobileNumber || '').replace(/\D/g, '');

    if (!/^01[3-9]\d{8}$/.test(digits)) {
      const err = new Error('Enter a valid 11-digit mobile banking number.');
      err.statusCode = 400;
      throw err;
    }

    if (!session || session.mobileNumber !== digits) {
      const err = new Error('Please request and verify your 6-digit OTP first.');
      err.statusCode = 400;
      throw err;
    }

    if (!session.verified) {
      if (String(otp || '').trim() !== session.otp) {
        const err = new Error('OTP has not been verified yet.');
        err.statusCode = 400;
        throw err;
      }
      session.verified = true;
    }

    const pinDigits = String(pin || '').replace(/\D/g, '');
    if (pinDigits.length < 4 || pinDigits.length > 5) {
      const err = new Error(`Enter your 4 or 5-digit ${method === 'bkash' ? 'bKash' : 'Nagad'} PIN.`);
      err.statusCode = 400;
      throw err;
    }

    accountMasked = maskPhone(digits);
    otpSessions.delete(key);
  } else if (method === 'card') {
    const numDigits = String(cardDetails?.cardNumber || '').replace(/\D/g, '');
    const holder = String(cardDetails?.cardHolder || '').trim();
    const expiry = String(cardDetails?.expiry || '').trim();
    const cvv = String(cardDetails?.cvv || '').replace(/\D/g, '');

    if (numDigits.length < 15 || numDigits.length > 16) {
      const err = new Error('Enter a valid 16-digit card number.');
      err.statusCode = 400;
      throw err;
    }
    if (!holder || holder.length < 2) {
      const err = new Error('Enter the cardholder name.');
      err.statusCode = 400;
      throw err;
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
      const err = new Error('Enter card expiry in MM/YY format.');
      err.statusCode = 400;
      throw err;
    }
    if (cvv.length < 3 || cvv.length > 4) {
      const err = new Error('Enter a valid 3 or 4-digit CVV.');
      err.statusCode = 400;
      throw err;
    }

    accountMasked = maskCard(numDigits);
  } else if (method === 'cod') {
    accountMasked = 'Cash on Delivery';
  }

  const normalizedStatus = outcome === 'failure' ? 'failed' : 'paid';
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const transactionRef = `SSLCZ-${order.orderNumber}-${suffix}`;
  const valId = normalizedStatus === 'paid' ? `VAL${Date.now().toString().slice(-8)}${suffix}` : '';

  return finalizeOrderPayment({
    order,
    customerId,
    provider: 'sslcommerz_sandbox',
    method,
    accountMasked,
    status: normalizedStatus,
    transactionRef,
    valId,
  });
}

async function handleSslCommerzCallback({ orderId, tranId, valId = '', status }) {
  const order = await orderRepository.findById(orderId);
  if (!order) {
    const err = new Error('Order not found.');
    err.statusCode = 404;
    throw err;
  }

  if (order.paymentStatus === 'paid') {
    return { order };
  }

  return finalizeOrderPayment({
    order,
    customerId: order.customerId,
    provider: 'sslcommerz_sandbox',
    method: 'sslcommerz',
    accountMasked: 'SSLCommerz Hosted',
    status: status === 'paid' ? 'paid' : 'failed',
    transactionRef: tranId || `SSLCZ-${order.orderNumber}`,
    valId,
  });
}

// Backward-compatible wrapper for legacy /demo/process callers
async function processPayment({ orderId, customerId, method = 'demo_card', outcome = 'success' }) {
  const order = await getAuthorizedUnpaidOrder(orderId, customerId);
  const normalizedStatus = outcome === 'failure' ? 'failed' : 'paid';
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const transactionRef = `SSLCZ-${order.orderNumber}-${suffix}`;

  return finalizeOrderPayment({
    order,
    customerId,
    provider: 'sslcommerz_sandbox',
    method,
    accountMasked: method,
    status: normalizedStatus,
    transactionRef,
  });
}

module.exports = {
  sendMobileOtp,
  verifyMobileOtp,
  initSslCommerzHostedSession,
  processSslCommerzSandbox,
  handleSslCommerzCallback,
  processPayment,
  ALLOWED_METHODS,
};
