const mockDb = require('../data/mockDb');
const { isMongoConnected } = require('../config/db');
const Payment = require('../models/Payment');
const { serializeDoc } = require('./mongoHelpers');

async function create(paymentData) {
  if (isMongoConnected()) {
    const doc = await Payment.create({
      ...paymentData,
      orderId: String(paymentData.orderId),
      customerId: String(paymentData.customerId),
    });
    return serializeDoc(doc);
  }
  const now = new Date().toISOString();
  const payment = {
    _id: mockDb.generateObjectId(),
    ...paymentData,
    createdAt: now,
    updatedAt: now,
  };
  mockDb.payments.unshift(payment);
  return payment;
}

async function findByOrderId(orderId) {
  if (isMongoConnected()) {
    const docs = await Payment.find({ orderId: String(orderId) })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(serializeDoc);
  }
  return mockDb.payments
    .filter((p) => p.orderId === orderId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findAll() {
  if (isMongoConnected()) {
    const docs = await Payment.find().sort({ createdAt: -1 }).lean();
    return docs.map(serializeDoc);
  }
  return [...mockDb.payments].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

module.exports = {
  create,
  findByOrderId,
  findAll,
};
