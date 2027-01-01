const reportRepository = require('../repositories/reportRepository');
const orderRepository = require('../repositories/orderRepository');
const foodRepository = require('../repositories/foodRepository');
const userRepository = require('../repositories/userRepository');
const realtimeService = require('../services/realtimeService');

const ALLOWED_TARGETS_BY_ROLE = {
  customer: ['restaurant', 'rider'],
  rider: ['customer', 'restaurant'],
  restaurant_owner: ['customer', 'rider'],
  admin: ['restaurant', 'rider', 'customer'],
};

async function createReport(req, res, next) {
  try {
    const {
      orderId = '',
      targetType,
      targetId = '',
      targetName = '',
      category = 'Service Issue',
      description = '',
    } = req.body || {};

    const allowed = ALLOWED_TARGETS_BY_ROLE[req.user.role] || [];
    if (!allowed.includes(targetType)) {
      return res.status(400).json({
        message: `As a ${req.user.role.replace('_', ' ')}, you can report: ${allowed.join(' or ')}.`,
      });
    }

    if (!String(description).trim() || String(description).trim().length < 6) {
      return res.status(400).json({
        message: 'Please provide a brief description of the issue (at least 6 characters).',
      });
    }

    let order = null;
    if (orderId) {
      order = await orderRepository.findById(orderId);
      if (!order) {
        return res.status(404).json({ message: 'Related order not found.' });
      }
    }

    let resolvedTargetId = targetId;
    let resolvedTargetUserId = '';
    let resolvedTargetName = targetName;

    if (targetType === 'restaurant') {
      const restaurants = await foodRepository.findAllRestaurants();
      const rest =
        restaurants.find((r) => r._id === targetId) ||
        restaurants.find((r) => r.name.toLowerCase() === String(targetName).toLowerCase()) ||
        (order?.items?.[0]
          ? restaurants.find(
              (r) =>
                r._id === order.items[0].restaurantId || r.name === order.items[0].restaurantName
            )
          : null);

      if (!rest) {
        return res.status(404).json({ message: 'Restaurant to report could not be found.' });
      }
      resolvedTargetId = rest._id;
      resolvedTargetUserId = rest.ownerId;
      resolvedTargetName = rest.name;
    } else if (targetType === 'rider') {
      const riderId = targetId || order?.riderId;
      if (!riderId) {
        return res.status(400).json({ message: 'No rider is associated with this order.' });
      }
      const rider = await userRepository.findById(riderId);
      if (!rider) {
        return res.status(404).json({ message: 'Rider not found.' });
      }
      resolvedTargetId = rider._id;
      resolvedTargetUserId = rider._id;
      resolvedTargetName = rider.name;
    } else if (targetType === 'customer') {
      const customerId = targetId || order?.customerId;
      if (!customerId) {
        return res.status(400).json({ message: 'No customer is associated with this order.' });
      }
      const customer = await userRepository.findById(customerId);
      if (!customer) {
        return res.status(404).json({ message: 'Customer not found.' });
      }
      resolvedTargetId = customer._id;
      resolvedTargetUserId = customer._id;
      resolvedTargetName = customer.name;
    }

    const report = await reportRepository.create({
      orderId: order?._id || '',
      orderNumber: order?.orderNumber || '',
      reporterId: req.user._id,
      reporterName: req.user.name,
      reporterRole: req.user.role,
      targetType,
      targetId: resolvedTargetId,
      targetUserId: resolvedTargetUserId,
      targetName: resolvedTargetName,
      category: String(category).trim() || 'Service Issue',
      description: String(description).trim(),
    });

    realtimeService.broadcast('report_created', { report });

    return res.status(201).json({
      report,
      message: 'Your report has been submitted to the Admin team for review.',
    });
  } catch (error) {
    return next(error);
  }
}

async function listMyReports(req, res, next) {
  try {
    const reports = await reportRepository.findByReporter(req.user._id);
    return res.json({ reports });
  } catch (error) {
    return next(error);
  }
}

module.exports = { createReport, listMyReports };
