const foodRepository = require('../repositories/foodRepository');
const orderRepository = require('../repositories/orderRepository');
const paymentRepository = require('../repositories/paymentRepository');
const reviewRepository = require('../repositories/reviewRepository');
const userRepository = require('../repositories/userRepository');
const { validateAndCalculateOffer } = require('../services/offerService');
const realtimeService = require('../services/realtimeService');

const DELIVERY_FEE = 45;
const STATUS_FLOW = [
  { status: 'pending', note: 'Order placed by customer.' },
  { status: 'confirmed', note: 'Restaurant confirmed your order.' },
  { status: 'preparing', note: 'Kitchen is preparing your dishes.' },
  { status: 'out_for_delivery', note: 'Rider picked up your order and is on the way.' },
  { status: 'delivered', note: 'Order delivered. Enjoy your meal!' },
];

async function createOrder(req, res, next) {
  try {
    const { items, deliveryAddress, promoCode = '' } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Your cart is empty.' });
    }

    if (
      !deliveryAddress ||
      !String(deliveryAddress.fullName || '').trim() ||
      !String(deliveryAddress.phone || '').trim() ||
      !String(deliveryAddress.street || '').trim() ||
      !String(deliveryAddress.city || '').trim()
    ) {
      return res.status(400).json({
        message: 'Full name, phone, street address, and city are required.',
      });
    }

    const foodIds = items.map((item) => item.foodId);
    const [dbFoods, allRestaurants] = await Promise.all([
      foodRepository.findByIds(foodIds),
      foodRepository.findAllRestaurants(),
    ]);
    const foodMap = new Map(dbFoods.map((f) => [f._id, f]));
    const restaurantMap = new Map(allRestaurants.map((r) => [r._id, r]));

    const normalizedItems = [];
    let subtotal = 0;

    for (const cartItem of items) {
      const food = foodMap.get(cartItem.foodId);
      if (!food) {
        return res.status(400).json({ message: `Food item not found: ${cartItem.foodId}` });
      }
      const restaurant = restaurantMap.get(food.restaurantId);
      if (restaurant && restaurant.isOpen === false) {
        return res.status(400).json({
          message: `${restaurant.name} is currently closed and not accepting new orders.`,
        });
      }
      const availableStock = Number(food.stock) || 0;
      if (!food.isAvailable || availableStock <= 0) {
        return res.status(400).json({ message: `${food.name} is currently out of stock.` });
      }

      const quantity = Math.max(1, parseInt(cartItem.quantity, 10) || 1);
      if (quantity > availableStock) {
        return res.status(400).json({
          message: `Only ${availableStock} left in stock for ${food.name}.`,
        });
      }
      subtotal += food.price * quantity;

      normalizedItems.push({
        foodId: food._id,
        restaurantId: food.restaurantId,
        name: food.name,
        restaurantName: food.restaurantName,
        price: food.price,
        quantity,
        image: food.image,
      });
    }

    let appliedPromoCode = null;
    let discount = 0;

    if (promoCode && String(promoCode).trim()) {
      const promoResult = await validateAndCalculateOffer(promoCode, subtotal);
      if (!promoResult.valid) {
        return res.status(400).json({ message: promoResult.message });
      }
      appliedPromoCode = promoResult.offer.code;
      discount = promoResult.discount;
    }

    // Deduct stock after all items and promo codes are validated
    const updatedFoods = await foodRepository.decrementStock(
      normalizedItems.map((item) => ({ foodId: item.foodId, quantity: item.quantity }))
    );

    const deliveryFee = DELIVERY_FEE;
    const totalAmount = Math.max(0, subtotal - discount + deliveryFee);
    const now = new Date().toISOString();

    const order = await orderRepository.create({
      customerId: req.user._id,
      items: normalizedItems,
      deliveryAddress: {
        fullName: deliveryAddress.fullName.trim(),
        phone: deliveryAddress.phone.trim(),
        street: deliveryAddress.street.trim(),
        city: deliveryAddress.city.trim(),
        notes: String(deliveryAddress.notes || '').trim(),
        lat:
          deliveryAddress.lat !== undefined && deliveryAddress.lat !== null && Number.isFinite(Number(deliveryAddress.lat))
            ? Number(deliveryAddress.lat)
            : null,
        lng:
          deliveryAddress.lng !== undefined && deliveryAddress.lng !== null && Number.isFinite(Number(deliveryAddress.lng))
            ? Number(deliveryAddress.lng)
            : null,
      },
      promoCode: appliedPromoCode,
      subtotal,
      discount,
      deliveryFee,
      totalAmount,
      status: 'pending',
      paymentStatus: 'unpaid',
      paymentMethod: null,
      statusHistory: [
        {
          status: 'pending',
          timestamp: now,
          note: 'Order created. Complete payment to send it to the restaurant.',
        },
      ],
    });

    realtimeService.broadcastStockUpdate(updatedFoods);

    return res.status(201).json({ order });
  } catch (error) {
    return next(error);
  }
}

async function listMyOrders(req, res, next) {
  try {
    const orders = await orderRepository.findByCustomer(req.user._id);
    return res.json({ orders });
  } catch (error) {
    return next(error);
  }
}

async function getOrderById(req, res, next) {
  try {
    const order = await orderRepository.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    if (order.customerId !== req.user._id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You do not have access to this order.' });
    }

    const [payments, reviews, riderReview, rider] = await Promise.all([
      paymentRepository.findByOrderId(order._id),
      reviewRepository.findByOrderId(order._id),
      reviewRepository.findRiderReviewByOrderId(order._id),
      order.riderId ? userRepository.findById(order.riderId) : Promise.resolve(null),
    ]);

    return res.json({
      order,
      payments,
      reviewedFoodIds: reviews.map((r) => r.foodId),
      riderReview,
      rider,
    });
  } catch (error) {
    return next(error);
  }
}

async function advanceOrderStatusDemo(req, res, next) {
  try {
    const order = await orderRepository.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    if (order.customerId !== req.user._id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You do not have access to this order.' });
    }

    const currentIndex = STATUS_FLOW.findIndex((step) => step.status === order.status);
    if (currentIndex === -1 || currentIndex >= STATUS_FLOW.length - 1) {
      return res.status(400).json({ message: 'Order is already delivered.' });
    }

    const nextStep = STATUS_FLOW[currentIndex + 1];
    const updatedOrder = await orderRepository.update(order._id, (target) => {
      target.status = nextStep.status;
      target.statusHistory.push({
        status: nextStep.status,
        timestamp: new Date().toISOString(),
        note: `${nextStep.note} (Demo advance)`,
      });
    });

    realtimeService.broadcast('order_updated', { order: updatedOrder });

    return res.json({ order: updatedOrder });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createOrder,
  listMyOrders,
  getOrderById,
  advanceOrderStatusDemo,
};
