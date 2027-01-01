const orderRepository = require('../repositories/orderRepository');
const foodRepository = require('../repositories/foodRepository');
const userRepository = require('../repositories/userRepository');
const reviewRepository = require('../repositories/reviewRepository');
const realtimeService = require('../services/realtimeService');

async function enrichOrdersWithPickup(orders) {
  const restaurants = await foodRepository.findAllRestaurants();
  const restById = new Map(restaurants.map((r) => [r._id, r]));
  const restByName = new Map(restaurants.map((r) => [r.name, r]));

  return orders.map((order) => {
    const pickups = [];
    const seen = new Set();
    for (const item of order.items) {
      const rest = restById.get(item.restaurantId) || restByName.get(item.restaurantName);
      const key = rest ? rest._id : item.restaurantName;
      if (!seen.has(key)) {
        seen.add(key);
        pickups.push({
          restaurantId: rest ? rest._id : item.restaurantId || '',
          name: rest ? rest.name : item.restaurantName,
          address: rest ? rest.address : 'Partner Kitchen, Dhaka',
          lat: rest?.lat ?? 23.7937,
          lng: rest?.lng ?? 90.4066,
        });
      }
    }
    return {
      ...order,
      pickupLocations: pickups,
    };
  });
}

async function getDashboard(req, res, next) {
  try {
    const rider = await userRepository.findById(req.user._id);
    const [rawAvailable, rawMine, reviews] = await Promise.all([
      rider?.isAvailable === false ? Promise.resolve([]) : orderRepository.findAvailableTasksForRiders(),
      orderRepository.findByRiderId(req.user._id),
      reviewRepository.findRiderReviewsByRiderId(req.user._id),
    ]);

    const [availableTasks, myOrders] = await Promise.all([
      enrichOrdersWithPickup(rawAvailable),
      enrichOrdersWithPickup(rawMine),
    ]);

    const activeDeliveries = myOrders.filter((o) => o.status !== 'delivered');
    const completedDeliveries = myOrders.filter((o) => o.status === 'delivered');
    const totalEarnings = completedDeliveries.reduce(
      (sum, o) => sum + (Number(o.deliveryFee) || 0),
      0
    );

    return res.json({
      rider,
      stats: {
        availableCount: availableTasks.length,
        activeCount: activeDeliveries.length,
        completedCount: completedDeliveries.length,
        totalEarnings,
        ratingAvg: rider?.ratingAvg || 0,
        ratingCount: rider?.ratingCount || 0,
      },
      availableTasks,
      activeDeliveries,
      completedDeliveries,
      reviews,
    });
  } catch (error) {
    return next(error);
  }
}

async function updateAvailability(req, res, next) {
  try {
    const { isAvailable } = req.body;
    const updated = await userRepository.updateRiderAvailability(req.user._id, Boolean(isAvailable));
    if (!updated) {
      return res.status(404).json({ message: 'Rider profile not found.' });
    }
    realtimeService.broadcast('rider_updated', { rider: updated });
    return res.json({ rider: updated });
  } catch (error) {
    return next(error);
  }
}

async function acceptTask(req, res, next) {
  try {
    const rider = await userRepository.findById(req.user._id);
    if (!rider || rider.isAvailable === false) {
      return res.status(400).json({
        message: 'Go online (Available) before accepting delivery tasks.',
      });
    }

    const order = await orderRepository.findById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    if (order.paymentStatus !== 'paid' || order.status !== 'preparing') {
      return res.status(400).json({
        message: 'This order is not currently open for rider pickup.',
      });
    }

    if (order.riderId) {
      return res.status(409).json({
        message: 'Another rider has already accepted this delivery task.',
      });
    }

    const now = new Date().toISOString();
    const updatedOrder = await orderRepository.update(order._id, (target) => {
      target.riderId = rider._id;
      target.riderName = rider.name;
      target.riderPhone = rider.phone || '';
      target.riderAssignedAt = now;
      target.statusHistory.push({
        status: target.status,
        timestamp: now,
        note: `Nearby rider ${rider.name} accepted the delivery task and is heading to the kitchen.`,
      });
    });

    realtimeService.broadcast('order_updated', { order: updatedOrder });
    return res.json({ order: updatedOrder });
  } catch (error) {
    return next(error);
  }
}

async function markDelivered(req, res, next) {
  try {
    const order = await orderRepository.findById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    if (order.riderId !== req.user._id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'This delivery is not assigned to you.' });
    }

    if (order.status !== 'out_for_delivery') {
      return res.status(400).json({
        message: 'Wait for the restaurant to hand over the food before marking it delivered.',
      });
    }

    const now = new Date().toISOString();
    const updatedOrder = await orderRepository.update(order._id, (target) => {
      target.status = 'delivered';
      target.deliveredAt = now;
      target.statusHistory.push({
        status: 'delivered',
        timestamp: now,
        note: `Order delivered to customer by rider ${req.user.name}.`,
      });
    });

    realtimeService.broadcast('order_updated', { order: updatedOrder });
    return res.json({ order: updatedOrder });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getDashboard,
  updateAvailability,
  acceptTask,
  markDelivered,
};
