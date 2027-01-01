const userRepository = require('../repositories/userRepository');
const foodRepository = require('../repositories/foodRepository');
const orderRepository = require('../repositories/orderRepository');
const offerRepository = require('../repositories/offerRepository');
const paymentRepository = require('../repositories/paymentRepository');
const reportRepository = require('../repositories/reportRepository');
const offerService = require('../services/offerService');
const aiAssistantService = require('../services/aiAssistantService');
const realtimeService = require('../services/realtimeService');

const ALLOWED_ROLES = ['customer', 'restaurant_owner', 'rider', 'admin'];
const ALLOWED_ORDER_STATUSES = [
  'pending',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
];

const STATUS_NOTES = {
  pending: 'Order marked pending.',
  confirmed: 'Order confirmed by admin.',
  preparing: 'Order marked as preparing.',
  out_for_delivery: 'Order marked out for delivery.',
  delivered: 'Order marked delivered by admin.',
};

async function getDashboard(req, res, next) {
  try {
    const [users, restaurants, foods, orders, offers, payments, reports] = await Promise.all([
      userRepository.findAll(),
      foodRepository.findAllRestaurants(),
      foodRepository.findAll(),
      orderRepository.findAll(),
      offerRepository.findAll(),
      paymentRepository.findAll(),
      reportRepository.findAll(),
    ]);

    const userMap = new Map(users.map((u) => [u._id, u]));
    const orderNumberMap = new Map(orders.map((o) => [o._id, o.orderNumber]));

    const paidOrders = orders.filter((o) => o.paymentStatus === 'paid' || o.status === 'delivered');

    const enrichedRestaurants = await Promise.all(
      restaurants.map(async (r) => {
        const activeOrders = await orderRepository.findActiveProcessingByRestaurant(r._id);
        const restFoods = foods.filter((f) => f.restaurantId === r._id);
        const restFoodIds = new Set(restFoods.map((f) => f._id));
        let revenue = 0;
        let unitsSold = 0;
        for (const o of paidOrders) {
          for (const item of o.items) {
            if (item.restaurantId === r._id || restFoodIds.has(item.foodId)) {
              revenue += (Number(item.price) || 0) * (Number(item.quantity) || 1);
              unitsSold += Number(item.quantity) || 1;
            }
          }
        }
        return {
          ...r,
          ownerName: userMap.get(r.ownerId)?.name || 'Unassigned',
          ownerBlocked: Boolean(userMap.get(r.ownerId)?.isBlocked),
          dishCount: restFoods.length,
          activeOrdersCount: activeOrders.length,
          revenue,
          unitsSold,
        };
      })
    );

    const enrichedPayments = payments.map((p) => ({
      ...p,
      orderNumber: orderNumberMap.get(p.orderId) || p.orderId,
      customerName: userMap.get(p.customerId)?.name || 'Customer',
    }));

    const enrichedReports = reports.map((rep) => {
      const targetUser = userMap.get(rep.targetUserId);
      return {
        ...rep,
        targetBlocked: Boolean(targetUser?.isBlocked),
      };
    });

    const roleCounts = users.reduce((acc, u) => {
      acc[u.role] = (acc[u.role] || 0) + 1;
      return acc;
    }, {});

    const statusCounts = ALLOWED_ORDER_STATUSES.map((status) => ({
      status,
      count: orders.filter((o) => o.status === status).length,
    }));

    const categoryStats = [...new Set(foods.map((f) => f.category))].map((category) => {
      const catFoodIds = new Set(foods.filter((f) => f.category === category).map((f) => f._id));
      let revenue = 0;
      let units = 0;
      for (const o of paidOrders) {
        for (const item of o.items) {
          if (catFoodIds.has(item.foodId)) {
            revenue += (Number(item.price) || 0) * (Number(item.quantity) || 1);
            units += Number(item.quantity) || 1;
          }
        }
      }
      return { category, dishCount: catFoodIds.size, revenue, units };
    });

    const totalRevenue = paidOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
    const activeOrdersCount = orders.filter((o) => o.status !== 'delivered').length;
    const outOfStockCount = foods.filter((f) => (Number(f.stock) || 0) <= 0 || !f.isAvailable).length;
    const now = Date.now();
    const activeOffersCount = offers.filter(
      (o) => o.isActive && new Date(o.expiresAt).getTime() > now
    ).length;
    const openRestaurantsCount = restaurants.filter((r) => r.isOpen).length;
    const openReportsCount = reports.filter((r) => r.status === 'open').length;
    const blockedUsersCount = users.filter((u) => u.isBlocked).length;

    const aiSummary = await aiAssistantService.askAssistant({
      user: req.user,
      message: 'Give me a full executive summary of the platform, sales, riders, restaurants, and issues',
    });

    return res.json({
      stats: {
        totalUsers: users.length,
        blockedUsersCount,
        roleCounts,
        totalRestaurants: restaurants.length,
        openRestaurantsCount,
        totalDishes: foods.length,
        outOfStockCount,
        totalOrders: orders.length,
        activeOrdersCount,
        totalRevenue,
        totalOffers: offers.length,
        activeOffersCount,
        totalPayments: payments.length,
        openReportsCount,
        totalReports: reports.length,
      },
      charts: {
        revenueByRestaurant: enrichedRestaurants.map((r) => ({
          id: r._id,
          name: r.name,
          revenue: r.revenue,
          unitsSold: r.unitsSold,
          dishCount: r.dishCount,
          isOpen: r.isOpen,
        })),
        orderStatusDistribution: statusCounts,
        categoryPerformance: categoryStats,
        paymentHealth: {
          paid: payments.filter((p) => p.status === 'paid').length,
          failed: payments.filter((p) => p.status !== 'paid').length,
        },
      },
      aiSummary,
      users,
      restaurants: enrichedRestaurants,
      orders,
      offers,
      payments: enrichedPayments,
      reports: enrichedReports,
    });
  } catch (error) {
    return next(error);
  }
}

async function updateUserRole(req, res, next) {
  try {
    const { role } = req.body;
    if (!ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({ message: `Invalid role. Allowed: ${ALLOWED_ROLES.join(', ')}.` });
    }

    if (req.params.id === req.user._id && role !== 'admin') {
      return res.status(400).json({ message: 'You cannot remove your own admin role.' });
    }

    const updated = await userRepository.updateRole(req.params.id, role);
    if (!updated) {
      return res.status(404).json({ message: 'User not found.' });
    }

    return res.json({ user: updated });
  } catch (error) {
    return next(error);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    const { isBlocked, reason = '' } = req.body;
    if (req.params.id === req.user._id && Boolean(isBlocked)) {
      return res.status(400).json({ message: 'You cannot block or deactivate your own admin account.' });
    }

    const target = await userRepository.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const updated = await userRepository.setBlockedStatus(
      req.params.id,
      Boolean(isBlocked),
      reason || 'Suspended by platform administrator'
    );

    if (updated.role === 'rider') {
      realtimeService.broadcast('rider_updated', { rider: updated });
    }

    return res.json({
      user: updated,
      message: updated.isBlocked
        ? `${updated.name} (${updated.role.replace('_', ' ')}) has been deactivated/blocked.`
        : `${updated.name} has been reactivated.`,
    });
  } catch (error) {
    return next(error);
  }
}

async function handleReportAction(req, res, next) {
  try {
    const { action, adminNote = '' } = req.body;
    const report = await reportRepository.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    let actionTaken = '';
    let nextStatus = 'resolved';
    let affectedUser = null;

    if (action === 'block_target') {
      if (!report.targetUserId) {
        return res.status(400).json({ message: 'No user account is linked to this report target.' });
      }
      if (report.targetUserId === req.user._id) {
        return res.status(400).json({ message: 'You cannot block your own admin account.' });
      }
      const blockReason =
        adminNote.trim() || `Account suspended following report (${report.category}): ${report.description}`;
      affectedUser = await userRepository.setBlockedStatus(report.targetUserId, true, blockReason);

      const labelMap = {
        rider: `Deactivated rider ${report.targetName}`,
        restaurant: `Closed owner access for ${report.targetName}`,
        customer: `Blocked customer ${report.targetName}`,
      };
      actionTaken = labelMap[report.targetType] || `Blocked ${report.targetName}`;
      nextStatus = 'resolved';

      if (affectedUser?.role === 'rider') {
        realtimeService.broadcast('rider_updated', { rider: affectedUser });
      }
    } else if (action === 'dismiss') {
      actionTaken = 'Dismissed after admin review';
      nextStatus = 'dismissed';
    } else if (action === 'resolve') {
      actionTaken = 'Resolved with warning/note';
      nextStatus = 'resolved';
    } else {
      return res.status(400).json({ message: 'Invalid action. Use block_target, resolve, or dismiss.' });
    }

    const updatedReport = await reportRepository.update(report._id, {
      status: nextStatus,
      adminNote: String(adminNote || '').trim(),
      actionTaken,
      resolvedBy: req.user.name,
      resolvedAt: new Date().toISOString(),
    });

    realtimeService.broadcast('report_updated', { report: updatedReport });

    return res.json({
      report: updatedReport,
      user: affectedUser,
      message: actionTaken,
    });
  } catch (error) {
    return next(error);
  }
}

async function createRestaurant(req, res, next) {
  try {
    const { name, cuisine, address, ownerId, lat, lng } = req.body;
    if (!name || !String(name).trim() || !address || !String(address).trim()) {
      return res.status(400).json({ message: 'Restaurant name and address are required.' });
    }

    const users = await userRepository.findAll();
    const defaultOwner =
      users.find((u) => u._id === ownerId) ||
      users.find((u) => u.role === 'restaurant_owner') ||
      req.user;

    const restaurant = await foodRepository.createRestaurant({
      name,
      cuisine,
      address,
      ownerId: defaultOwner._id,
      lat,
      lng,
    });

    return res.status(201).json({
      restaurant: {
        ...restaurant,
        ownerName: defaultOwner.name,
        dishCount: 0,
        activeOrdersCount: 0,
        revenue: 0,
        unitsSold: 0,
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function updateRestaurant(req, res, next) {
  try {
    const allRestaurants = await foodRepository.findAllRestaurants();
    const existing = allRestaurants.find((r) => r._id === req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Restaurant not found.' });
    }

    if (req.body.isOpen === false) {
      const activeOrders = await orderRepository.findActiveProcessingByRestaurant(existing._id);
      if (activeOrders.length > 0) {
        return res.status(400).json({
          message: `Cannot mark "${existing.name}" as closed while ${activeOrders.length} order(s) are still being processed.`,
        });
      }
    }

    const updated = await foodRepository.updateRestaurant(req.params.id, req.body);
    return res.json({ restaurant: updated });
  } catch (error) {
    return next(error);
  }
}

async function createOffer(req, res, next) {
  try {
    const offer = await offerService.createValidatedOffer(req.body, {
      id: req.user._id,
      name: req.user.name,
      role: req.user.role,
    });
    realtimeService.broadcast('offers_updated', { offer });
    return res.status(201).json({ offer });
  } catch (error) {
    return next(error);
  }
}

async function updateOffer(req, res, next) {
  try {
    const offer = await offerService.updateValidatedOffer(req.params.id, req.body);
    realtimeService.broadcast('offers_updated', { offer });
    return res.json({ offer });
  } catch (error) {
    return next(error);
  }
}

async function deleteOffer(req, res, next) {
  try {
    const deleted = await offerRepository.remove(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Promo offer not found.' });
    }
    realtimeService.broadcast('offers_updated', { deletedId: deleted._id });
    return res.json({ deletedId: deleted._id, message: `Promo code ${deleted.code} deleted.` });
  } catch (error) {
    return next(error);
  }
}

async function updateOrderStatus(req, res, next) {
  try {
    const { status } = req.body;
    if (!ALLOWED_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `Invalid status. Allowed: ${ALLOWED_ORDER_STATUSES.join(', ')}.`,
      });
    }

    const order = await orderRepository.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    if (order.status === status) {
      return res.json({ order });
    }

    const updatedOrder = await orderRepository.update(order._id, (target) => {
      target.status = status;
      target.statusHistory.push({
        status,
        timestamp: new Date().toISOString(),
        note: STATUS_NOTES[status] || 'Status updated by admin.',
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
  updateUserRole,
  updateUserStatus,
  handleReportAction,
  createRestaurant,
  updateRestaurant,
  createOffer,
  updateOffer,
  deleteOffer,
  updateOrderStatus,
};
