const mockDb = require('../data/mockDb');
const { isMongoConnected } = require('../config/db');
const Order = require('../models/Order');
const Food = require('../models/Food');
const { serializeDoc, isValidObjectId } = require('./mongoHelpers');

async function generateMongoOrderNumber() {
  const count = await Order.countDocuments();
  let seq = 1001 + count;
  while (await Order.exists({ orderNumber: `HB-${seq}` })) {
    seq += 1;
  }
  return `HB-${seq}`;
}

async function create(orderData) {
  if (isMongoConnected()) {
    const orderNumber = await generateMongoOrderNumber();
    const doc = await Order.create({
      orderNumber,
      riderId: null,
      riderName: null,
      riderPhone: null,
      riderAssignedAt: null,
      handedOverAt: null,
      deliveredAt: null,
      ...orderData,
      customerId: String(orderData.customerId),
    });
    return serializeDoc(doc);
  }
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
  if (isMongoConnected()) {
    const docs = await Order.find({ customerId: String(customerId) })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(serializeDoc);
  }
  return mockDb.orders
    .filter((o) => o.customerId === customerId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findByFoodIds(foodIds, { paidOnly = false } = {}) {
  const idList = foodIds.map(String);
  if (isMongoConnected()) {
    const filter = { 'items.foodId': { $in: idList } };
    if (paidOnly) filter.paymentStatus = 'paid';
    const docs = await Order.find(filter).sort({ createdAt: -1 }).lean();
    return docs.map(serializeDoc);
  }
  const idSet = new Set(idList);
  return mockDb.orders
    .filter((o) => {
      if (paidOnly && o.paymentStatus !== 'paid') return false;
      return o.items.some((item) => idSet.has(item.foodId));
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findByRestaurantIds(restaurantIds, { paidOnly = false } = {}) {
  const restList = restaurantIds.map(String);
  if (isMongoConnected()) {
    const foods = await Food.find({ restaurantId: { $in: restList } }).select('_id').lean();
    const foodIds = foods.map((f) => String(f._id));
    const filter = {
      $or: [
        { 'items.restaurantId': { $in: restList } },
        { 'items.foodId': { $in: foodIds } },
      ],
    };
    if (paidOnly) filter.paymentStatus = 'paid';
    const docs = await Order.find(filter).sort({ createdAt: -1 }).lean();
    return docs.map(serializeDoc);
  }
  const restSet = new Set(restList);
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
  const restId = String(restaurantId);
  if (isMongoConnected()) {
    const foods = await Food.find({ restaurantId: restId }).select('_id').lean();
    const foodIds = foods.map((f) => String(f._id));
    const docs = await Order.find({
      status: { $ne: 'delivered' },
      paymentStatus: 'paid',
      $or: [{ 'items.restaurantId': restId }, { 'items.foodId': { $in: foodIds } }],
    }).lean();
    return docs.map(serializeDoc);
  }
  const foodIds = new Set(
    mockDb.foods.filter((f) => f.restaurantId === restId).map((f) => f._id)
  );
  return mockDb.orders.filter((o) => {
    if (o.status === 'delivered') return false;
    if (o.paymentStatus !== 'paid') return false;
    return o.items.some(
      (item) => item.restaurantId === restId || foodIds.has(item.foodId)
    );
  });
}

async function findAvailableTasksForRiders() {
  if (isMongoConnected()) {
    const docs = await Order.find({
      paymentStatus: 'paid',
      status: 'preparing',
      $or: [{ riderId: null }, { riderId: '' }],
    })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(serializeDoc);
  }
  return mockDb.orders
    .filter((o) => o.paymentStatus === 'paid' && o.status === 'preparing' && !o.riderId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findByRiderId(riderId) {
  if (isMongoConnected()) {
    const docs = await Order.find({ riderId: String(riderId) })
      .sort({ updatedAt: -1 })
      .lean();
    return docs.map(serializeDoc);
  }
  return mockDb.orders
    .filter((o) => o.riderId === riderId)
    .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
}

async function findAll() {
  if (isMongoConnected()) {
    const docs = await Order.find().sort({ createdAt: -1 }).lean();
    return docs.map(serializeDoc);
  }
  return [...mockDb.orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findById(id) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const doc = await Order.findById(id).lean();
    return serializeDoc(doc);
  }
  return mockDb.orders.find((o) => o._id === id) || null;
}

async function update(id, updater) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const order = await Order.findById(id);
    if (!order) return null;
    updater(order);
    await order.save();
    return serializeDoc(order);
  }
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
