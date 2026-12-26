const mockDb = require('../data/mockDb');

async function create(orderData) {
  const now = new Date().toISOString();
  const order = {
    _id: mockDb.generateObjectId(),
    orderNumber: mockDb.nextOrderNumber(),
    riderId: null,
    riderName: null,
    riderPhone: null,
    riderAssignedAt: null,
    handedOverAt: null,
    deliveredAt: null,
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

async function findByFoodIds(foodIds, { paidOnly = false } = {}) {
  const idSet = new Set(foodIds);
  return mockDb.orders
    .filter((o) => {
      if (paidOnly && o.paymentStatus !== 'paid') return false;
      return o.items.some((item) => idSet.has(item.foodId));
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findByRestaurantIds(restaurantIds, { paidOnly = false } = {}) {
  const restSet = new Set(restaurantIds);
  const foodIds = new Set(
    mockDb.foods.filter((f) => restSet.has(f.restaurantId)).map((f) => f._id)
  );
  return mockDb.orders
    .filter((o) => {
      if (paidOnly && o.paymentStatus !== 'paid') return false;
      return o.items.some(
        (item) => restSet.has(item.restaurantId) || foodIds.has(item.foodId)
      );
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findActiveProcessingByRestaurant(restaurantId) {
  const foodIds = new Set(
    mockDb.foods.filter((f) => f.restaurantId === restaurantId).map((f) => f._id)
  );
  return mockDb.orders.filter((o) => {
    if (o.status === 'delivered') return false;
    if (o.paymentStatus === 'failed') return false;
    // Paid orders not yet delivered are actively being processed
    if (o.paymentStatus !== 'paid') return false;
    return o.items.some(
      (item) => item.restaurantId === restaurantId || foodIds.has(item.foodId)
    );
  });
}

async function findAvailableTasksForRiders() {
  return mockDb.orders
    .filter(
      (o) =>
        o.paymentStatus === 'paid' &&
        o.status === 'preparing' &&
        !o.riderId
    )
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findByRiderId(riderId) {
  return mockDb.orders
    .filter((o) => o.riderId === riderId)
    .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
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
  findByRestaurantIds,
  findActiveProcessingByRestaurant,
  findAvailableTasksForRiders,
  findByRiderId,
  findAll,
  findById,
  update,
};
