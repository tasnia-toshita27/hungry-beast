const mockDb = require('../data/mockDb');

async function create(paymentData) {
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
  return mockDb.payments
    .filter((p) => p.orderId === orderId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findAll() {
  return [...mockDb.payments].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

module.exports = {
  create,
  findByOrderId,
  findAll,
};
