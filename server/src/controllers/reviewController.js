const orderRepository = require('../repositories/orderRepository');
const reviewRepository = require('../repositories/reviewRepository');
const foodRepository = require('../repositories/foodRepository');
const userRepository = require('../repositories/userRepository');
const realtimeService = require('../services/realtimeService');

async function listReviews(req, res, next) {
  try {
    const { foodId } = req.query;
    if (!foodId) {
      return res.status(400).json({ message: 'foodId query parameter is required.' });
    }
    const reviews = await reviewRepository.findByFoodId(foodId);
    return res.json({ reviews });
  } catch (error) {
    return next(error);
  }
}

async function createReview(req, res, next) {
  try {
    const { orderId, foodId, rating, comment = '' } = req.body;

    if (!orderId || !foodId) {
      return res.status(400).json({ message: 'orderId and foodId are required.' });
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Rating must be an integer between 1 and 5.' });
    }

    const order = await orderRepository.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    if (order.customerId !== req.user._id) {
      return res.status(403).json({ message: 'You can only review items from your own orders.' });
    }

    if (order.status !== 'delivered') {
      return res.status(400).json({
        message: 'Reviews can only be submitted once the order is delivered.',
      });
    }

    const orderedItem = order.items.find((item) => item.foodId === foodId);
    if (!orderedItem) {
      return res.status(400).json({ message: 'This food item was not part of the specified order.' });
    }

    const existing = await reviewRepository.findExisting({
      orderId,
      foodId,
      customerId: req.user._id,
    });
    if (existing) {
      return res.status(409).json({ message: 'You have already reviewed this dish for this order.' });
    }

    const review = await reviewRepository.create({
      orderId,
      foodId,
      customerId: req.user._id,
      customerName: req.user.name,
      rating: numericRating,
      comment: String(comment).trim(),
    });

    const updatedFood = await foodRepository.recalculateRating(foodId);

    return res.status(201).json({
      review,
      food: updatedFood,
    });
  } catch (error) {
    return next(error);
  }
}

async function createRiderReview(req, res, next) {
  try {
    const { orderId, rating, comment = '' } = req.body;

    if (!orderId) {
      return res.status(400).json({ message: 'orderId is required.' });
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Rating must be an integer between 1 and 5.' });
    }

    const order = await orderRepository.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    if (order.customerId !== req.user._id) {
      return res.status(403).json({ message: 'You can only rate riders from your own orders.' });
    }

    if (order.status !== 'delivered') {
      return res.status(400).json({
        message: 'You can rate the rider once your order has been delivered.',
      });
    }

    if (!order.riderId) {
      return res.status(400).json({ message: 'No rider was assigned to this order.' });
    }

    const existing = await reviewRepository.findRiderReviewByOrderId(order._id);
    if (existing) {
      return res.status(409).json({ message: 'You have already rated the rider for this order.' });
    }

    const review = await reviewRepository.createRiderReview({
      orderId: order._id,
      riderId: order.riderId,
      customerId: req.user._id,
      customerName: req.user.name,
      rating: numericRating,
      comment: String(comment).trim(),
    });

    const updatedRider = await userRepository.recalculateRiderRating(order.riderId);
    realtimeService.broadcast('rider_updated', { rider: updatedRider });

    return res.status(201).json({
      review,
      rider: updatedRider,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listReviews, createReview, createRiderReview };
