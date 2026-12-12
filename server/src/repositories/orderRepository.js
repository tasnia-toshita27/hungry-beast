const mockDb = require('../data/mockDb');

async function create(orderData) {
  const now = new Date().toISOString();
  const order = {
    _id: mockDb.generateObjectId(),
    orderNumber: mockDb.nextOrderNumber(),
    ...orderData,
    createdAt: now,
    updatedAt: now,
  };
  mockDb.orders.unshift(order);
  return order;
}

async function findByCustomer(customerId) {
  return mockDb.orders
    .filter((o) => o.customerId === customerId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findByFoodIds(foodIds) {
  const idSet = new Set(foodIds);
  return mockDb.orders
    .filter((o) => o.items.some((item) => idSet.has(item.foodId)))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findAll() {
  return [...mockDb.orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findById(id) {
  return mockDb.orders.find((o) => o._id === id) || null;
}

async function update(id, updater) {
  const order = mockDb.orders.find((o) => o._id === id);
  if (!order) return null;
  updater(order);
  order.updatedAt = new Date().toISOString();
  return order;
}

module.exports = {
  create,
  findByCustomer,
  findByFoodIds,
  findAll,
  findById,
  update,
};
