const userRepository = require('../repositories/userRepository');
const foodRepository = require('../repositories/foodRepository');
const orderRepository = require('../repositories/orderRepository');
const offerRepository = require('../repositories/offerRepository');
const paymentRepository = require('../repositories/paymentRepository');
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
    const [users, restaurants, foods, orders, offers, payments] = await Promise.all([
      userRepository.findAll(),
      foodRepository.findAllRestaurants(),
      foodRepository.findAll(),
      orderRepository.findAll(),
      offerRepository.findAll(),
      paymentRepository.findAll(),
    ]);

    const userNameMap = new Map(users.map((u) => [u._id, u.name]));
    const orderNumberMap = new Map(orders.map((o) => [o._id, o.orderNumber]));

    const enrichedRestaurants = restaurants.map((r) => ({
      ...r,
      ownerName: userNameMap.get(r.ownerId) || 'Unassigned',
      dishCount: foods.filter((f) => f.restaurantId === r._id).length,
    }));

    const enrichedPayments = payments.map((p) => ({
      ...p,
      orderNumber: orderNumberMap.get(p.orderId) || p.orderId,
      customerName: userNameMap.get(p.customerId) || 'Customer',
    }));

    const roleCounts = users.reduce((acc, u) => {
      acc[u.role] = (acc[u.role] || 0) + 1;
      return acc;
    }, {});

    const totalRevenue = orders
      .filter((o) => o.paymentStatus === 'paid' || o.status === 'delivered')
      .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

    const activeOrdersCount = orders.filter((o) => o.status !== 'delivered').length;
    const outOfStockCount = foods.filter((f) => (Number(f.stock) || 0) <= 0 || !f.isAvailable).length;
    const activeOffersCount = offers.filter((o) => o.isActive).length;
    const openRestaurantsCount = restaurants.filter((r) => r.isOpen).length;

    return res.json({
      stats: {
        totalUsers: users.length,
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
      },
      users,
      restaurants: enrichedRestaurants,
      orders,
      offers,
      payments: enrichedPayments,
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

async function createRestaurant(req, res, next) {
  try {
    const { name, cuisine, address, ownerId } = req.body;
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
    });

    return res.status(201).json({
      restaurant: {
        ...restaurant,
        ownerName: defaultOwner.name,
        dishCount: 0,
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function updateRestaurant(req, res, next) {
  try {
    const updated = await foodRepository.updateRestaurant(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ message: 'Restaurant not found.' });
    }
    return res.json({ restaurant: updated });
  } catch (error) {
    return next(error);
  }
}

async function createOffer(req, res, next) {
  try {
    const { code, title, description, discountType, discountValue, maxDiscount, minOrderAmount, expiresAt } =
      req.body;

    if (!code || !String(code).trim() || !title || !String(title).trim()) {
      return res.status(400).json({ message: 'Promo code and title are required.' });
    }

    const numericValue = Number(discountValue);
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      return res.status(400).json({ message: 'Discount value must be greater than 0.' });
    }

    if (discountType === 'percentage' && numericValue > 90) {
      return res.status(400).json({ message: 'Percentage discount cannot exceed 90%.' });
    }

    const existing = await offerRepository.findByCode(code);
    if (existing) {
      return res.status(409).json({ message: `Promo code "${existing.code}" already exists.` });
    }

    const offer = await offerRepository.create({
      code,
      title,
      description,
      discountType,
      discountValue: numericValue,
      maxDiscount: maxDiscount || numericValue,
      minOrderAmount: minOrderAmount || 0,
      expiresAt,
    });

    return res.status(201).json({ offer });
  } catch (error) {
    return next(error);
  }
}

async function updateOffer(req, res, next) {
  try {
    const updated = await offerRepository.update(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ message: 'Promo offer not found.' });
    }
    return res.json({ offer: updated });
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
  createRestaurant,
  updateRestaurant,
  createOffer,
  updateOffer,
  deleteOffer,
  updateOrderStatus,
};
