const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const foodRepository = require('../repositories/foodRepository');
const orderRepository = require('../repositories/orderRepository');
const reviewRepository = require('../repositories/reviewRepository');
const realtimeService = require('../services/realtimeService');

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_ORDER_STATUSES = [
  'pending',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
];

const STATUS_NOTES = {
  pending: 'Order placed by customer.',
  confirmed: 'Restaurant confirmed the order.',
  preparing: 'Kitchen started preparing your dishes.',
  out_for_delivery: 'Order handed off for delivery.',
  delivered: 'Order delivered to customer.',
};

async function getOwnerRestaurants(user) {
  return foodRepository.findRestaurantsByOwner(user._id);
}

async function getDashboard(req, res, next) {
  try {
    const restaurants = await getOwnerRestaurants(req.user);
    const restaurantIds = restaurants.map((r) => r._id);
    const foods = await foodRepository.findByRestaurantIds(restaurantIds);
    const foodIds = foods.map((f) => f._id);
    const foodNameMap = new Map(foods.map((f) => [f._id, f.name]));

    const [orders, rawReviews] = await Promise.all([
      orderRepository.findByFoodIds(foodIds),
      reviewRepository.findByFoodIds(foodIds),
    ]);

    const reviews = rawReviews.map((rev) => ({
      ...rev,
      foodName: foodNameMap.get(rev.foodId) || 'Menu Item',
    }));

    const outOfStockCount = foods.filter((f) => (Number(f.stock) || 0) <= 0 || !f.isAvailable).length;
    const lowStockCount = foods.filter((f) => f.stock > 0 && f.stock <= 3).length;
    const activeOrdersCount = orders.filter((o) => o.status !== 'delivered').length;
    const totalRevenue = orders
      .filter((o) => o.paymentStatus === 'paid' || o.status === 'delivered')
      .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

    return res.json({
      restaurants,
      stats: {
        totalItems: foods.length,
        outOfStockCount,
        lowStockCount,
        totalOrders: orders.length,
        activeOrdersCount,
        totalRevenue,
        totalReviews: reviews.length,
      },
      foods,
      orders,
      reviews,
    });
  } catch (error) {
    return next(error);
  }
}

async function createFood(req, res, next) {
  try {
    const { restaurantId, name, category, description, price, stock, image, prepTimeMinutes } =
      req.body;

    if (!name || !String(name).trim() || !category || !String(category).trim()) {
      return res.status(400).json({ message: 'Dish name and category are required.' });
    }

    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({ message: 'Price must be greater than 0.' });
    }

    const numericStock = parseInt(stock, 10);
    if (Number.isNaN(numericStock) || numericStock < 0) {
      return res.status(400).json({ message: 'Stock must be 0 or greater.' });
    }

    const restaurants = await getOwnerRestaurants(req.user);
    const targetRestaurant =
      restaurants.find((r) => r._id === restaurantId) || restaurants[0];

    if (!targetRestaurant) {
      return res.status(400).json({ message: 'No restaurant found for this owner account.' });
    }

    const fallbackImage =
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80';

    const food = await foodRepository.create({
      restaurantId: targetRestaurant._id,
      restaurantName: targetRestaurant.name,
      name,
      category,
      description,
      price: numericPrice,
      stock: numericStock,
      image: String(image || '').trim() || fallbackImage,
      prepTimeMinutes: prepTimeMinutes || 15,
    });

    realtimeService.broadcast('food_created', { food });
    return res.status(201).json({ food });
  } catch (error) {
    return next(error);
  }
}

async function updateFood(req, res, next) {
  try {
    const food = await foodRepository.findById(req.params.id);
    if (!food) {
      return res.status(404).json({ message: 'Food item not found.' });
    }

    const restaurants = await getOwnerRestaurants(req.user);
    const ownsFood = restaurants.some((r) => r._id === food.restaurantId);
    if (!ownsFood && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You do not own this food item.' });
    }

    if (req.body.stock !== undefined) {
      const parsedStock = parseInt(req.body.stock, 10);
      if (Number.isNaN(parsedStock) || parsedStock < 0) {
        return res.status(400).json({ message: 'Stock must be 0 or greater.' });
      }
    }

    if (req.body.price !== undefined) {
      const parsedPrice = Number(req.body.price);
      if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        return res.status(400).json({ message: 'Price must be greater than 0.' });
      }
    }

    const updated = await foodRepository.update(food._id, req.body);
    realtimeService.broadcastStockUpdate(updated);
    return res.json({ food: updated });
  } catch (error) {
    return next(error);
  }
}

async function deleteFood(req, res, next) {
  try {
    const food = await foodRepository.findById(req.params.id);
    if (!food) {
      return res.status(404).json({ message: 'Food item not found.' });
    }

    const restaurants = await getOwnerRestaurants(req.user);
    const ownsFood = restaurants.some((r) => r._id === food.restaurantId);
    if (!ownsFood && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You do not own this food item.' });
    }

    await foodRepository.remove(food._id);
    realtimeService.broadcast('food_deleted', { foodId: food._id });
    return res.json({ deletedId: food._id, message: `${food.name} removed from menu.` });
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

    const restaurants = await getOwnerRestaurants(req.user);
    const foods = await foodRepository.findByRestaurantIds(restaurants.map((r) => r._id));
    const ownerFoodIds = new Set(foods.map((f) => f._id));
    const hasOwnerItem = order.items.some((item) => ownerFoodIds.has(item.foodId));

    if (!hasOwnerItem && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'This order does not belong to your restaurant.' });
    }

    if (order.status === status) {
      return res.json({ order });
    }

    const updatedOrder = await orderRepository.update(order._id, (target) => {
      target.status = status;
      target.statusHistory.push({
        status,
        timestamp: new Date().toISOString(),
        note: `${STATUS_NOTES[status] || 'Status updated.'} (Updated by restaurant)`,
      });
    });

    realtimeService.broadcast('order_updated', { order: updatedOrder });
    return res.json({ order: updatedOrder });
  } catch (error) {
    return next(error);
  }
}

async function uploadFoodImage(req, res, next) {
  try {
    const { dataUrl, filename = 'dish' } = req.body || {};
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ message: 'Image data is required.' });
    }

    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({ message: 'Invalid image format. Please upload a JPG, PNG, WebP, or GIF image.' });
    }

    const mimeType = match[1].toLowerCase();
    const ext = MIME_TO_EXT[mimeType];
    if (!ext) {
      return res.status(400).json({ message: 'Unsupported image type. Use JPG, PNG, WebP, or GIF.' });
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > MAX_UPLOAD_BYTES) {
      return res.status(400).json({ message: 'Image must be 5 MB or smaller.' });
    }

    const safeBase = String(filename)
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9-_]/g, '_')
      .slice(0, 32) || 'dish';
    const uniqueName = `${safeBase}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}${ext}`;
    const uploadsDir = path.join(__dirname, '..', '..', 'public', 'uploads');
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, uniqueName), buffer);

    const protocol = req.protocol || 'http';
    const host = req.get('host') || 'localhost:5000';
    const imageUrl = `${protocol}://${host}/uploads/${uniqueName}`;

    return res.status(201).json({ imageUrl, filename: uniqueName });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getDashboard,
  createFood,
  updateFood,
  deleteFood,
  updateOrderStatus,
  uploadFoodImage,
};
