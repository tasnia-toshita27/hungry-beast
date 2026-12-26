const mockDb = require('../data/mockDb');

async function findByFoodId(foodId) {
  return mockDb.reviews
    .filter((r) => r.foodId === foodId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findByFoodIds(foodIds) {
  const idSet = new Set(foodIds);
  return mockDb.reviews
    .filter((r) => idSet.has(r.foodId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findByOrderId(orderId) {
  return mockDb.reviews.filter((r) => r.orderId === orderId);
}

async function findExisting({ orderId, foodId, customerId }) {
  return (
    mockDb.reviews.find(
      (r) => r.orderId === orderId && r.foodId === foodId && r.customerId === customerId
    ) || null
  );
}

async function create(reviewData) {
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
  return mockDb.riderReviews
    .filter((r) => r.riderId === riderId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findRiderReviewByOrderId(orderId) {
  return mockDb.riderReviews.find((r) => r.orderId === orderId) || null;
}

async function createRiderReview(reviewData) {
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

module.exports = {
  findByFoodId,
  findByFoodIds,
  findByOrderId,
  findExisting,
  create,
  findRiderReviewsByRiderId,
  findRiderReviewByOrderId,
  createRiderReview,
};
