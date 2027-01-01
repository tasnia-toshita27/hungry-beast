const mockDb = require('../data/mockDb');
const { isMongoConnected } = require('../config/db');
const Review = require('../models/Review');
const RiderReview = require('../models/RiderReview');
const { serializeDoc } = require('./mongoHelpers');

async function findByFoodId(foodId) {
  if (isMongoConnected()) {
    const docs = await Review.find({ foodId: String(foodId) })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(serializeDoc);
  }
  return mockDb.reviews
    .filter((r) => r.foodId === foodId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findByFoodIds(foodIds) {
  const idList = foodIds.map(String);
  if (isMongoConnected()) {
    const docs = await Review.find({ foodId: { $in: idList } })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(serializeDoc);
  }
  const idSet = new Set(idList);
  return mockDb.reviews
    .filter((r) => idSet.has(r.foodId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findByOrderId(orderId) {
  if (isMongoConnected()) {
    const docs = await Review.find({ orderId: String(orderId) }).lean();
    return docs.map(serializeDoc);
  }
  return mockDb.reviews.filter((r) => r.orderId === orderId);
}

async function findExisting({ orderId, foodId, customerId }) {
  if (isMongoConnected()) {
    const doc = await Review.findOne({
      orderId: String(orderId),
      foodId: String(foodId),
      customerId: String(customerId),
    }).lean();
    return serializeDoc(doc);
  }
  return (
    mockDb.reviews.find(
      (r) => r.orderId === orderId && r.foodId === foodId && r.customerId === customerId
    ) || null
  );
}

async function create(reviewData) {
  if (isMongoConnected()) {
    const doc = await Review.create({
      ...reviewData,
      orderId: String(reviewData.orderId),
      foodId: String(reviewData.foodId),
      customerId: String(reviewData.customerId),
    });
    return serializeDoc(doc);
  }
  const now = new Date().toISOString();
  const review = {
    _id: mockDb.generateObjectId(),
    ...reviewData,
    createdAt: now,
    updatedAt: now,
  };
  mockDb.reviews.unshift(review);
  return review;
}

async function findRiderReviewsByRiderId(riderId) {
  if (isMongoConnected()) {
    const docs = await RiderReview.find({ riderId: String(riderId) })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(serializeDoc);
  }
  return mockDb.riderReviews
    .filter((r) => r.riderId === riderId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findRiderReviewByOrderId(orderId) {
  if (isMongoConnected()) {
    const doc = await RiderReview.findOne({ orderId: String(orderId) }).lean();
    return serializeDoc(doc);
  }
  return mockDb.riderReviews.find((r) => r.orderId === orderId) || null;
}

async function createRiderReview(reviewData) {
  if (isMongoConnected()) {
    const doc = await RiderReview.create({
      ...reviewData,
      orderId: String(reviewData.orderId),
      riderId: String(reviewData.riderId),
      customerId: String(reviewData.customerId),
    });
    return serializeDoc(doc);
  }
  const now = new Date().toISOString();
  const review = {
    _id: mockDb.generateObjectId(),
    ...reviewData,
    createdAt: now,
    updatedAt: now,
  };
  mockDb.riderReviews.unshift(review);
  return review;
}

async function findAllRiderReviews() {
  if (isMongoConnected()) {
    const docs = await RiderReview.find().sort({ createdAt: -1 }).lean();
    return docs.map(serializeDoc);
  }
  return [...mockDb.riderReviews].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

module.exports = {
  findByFoodId,
  findByFoodIds,
  findByOrderId,
  findExisting,
  create,
  findRiderReviewsByRiderId,
  findRiderReviewByOrderId,
  createRiderReview,
  findAllRiderReviews,
};
