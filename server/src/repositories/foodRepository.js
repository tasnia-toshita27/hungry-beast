const mockDb = require('../data/mockDb');
const { isMongoConnected } = require('../config/db');
const Food = require('../models/Food');
const Restaurant = require('../models/Restaurant');
const Review = require('../models/Review');
const { serializeDoc, isValidObjectId } = require('./mongoHelpers');

async function findAll({ search = '', category = '', sort = '', featured = '' } = {}) {
  let results;
  if (isMongoConnected()) {
    const docs = await Food.find().lean();
    results = docs.map(serializeDoc);
  } else {
    results = [...mockDb.foods];
  }

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    results = results.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.restaurantName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }

  if (category && category.trim() && category.trim().toLowerCase() !== 'all') {
    const cat = category.trim().toLowerCase();
    results = results.filter((item) => item.category.toLowerCase() === cat);
  }

  if (featured === 'true' || featured === true) {
    results = results.filter((item) => item.isFeatured);
  }

  switch (sort) {
    case 'price_asc':
      results.sort((a, b) => a.price - b.price);
      break;
    case 'price_desc':
      results.sort((a, b) => b.price - a.price);
      break;
    case 'rating':
      results.sort((a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount);
      break;
    default:
      results.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
      break;
  }

  return results;
}

async function findById(id) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const doc = await Food.findById(id).lean();
    return serializeDoc(doc);
  }
  return mockDb.foods.find((item) => item._id === id) || null;
}

async function findByIds(ids) {
  if (isMongoConnected()) {
    const validIds = ids.filter(isValidObjectId);
    if (validIds.length === 0) return [];
    const docs = await Food.find({ _id: { $in: validIds } }).lean();
    return docs.map(serializeDoc);
  }
  const idSet = new Set(ids);
  return mockDb.foods.filter((item) => idSet.has(item._id));
}

async function findByRestaurantIds(restaurantIds) {
  if (isMongoConnected()) {
    const docs = await Food.find({ restaurantId: { $in: restaurantIds.map(String) } })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(serializeDoc);
  }
  const idSet = new Set(restaurantIds);
  return mockDb.foods
    .filter((item) => idSet.has(item.restaurantId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findRestaurantsByOwner(ownerId) {
  if (isMongoConnected()) {
    const docs = await Restaurant.find({ ownerId: String(ownerId) })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(serializeDoc);
  }
  return mockDb.restaurants.filter((r) => r.ownerId === ownerId);
}

async function findAllRestaurants() {
  if (isMongoConnected()) {
    const docs = await Restaurant.find().sort({ createdAt: -1 }).lean();
    return docs.map(serializeDoc);
  }
  return [...mockDb.restaurants].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function createRestaurant({ name, cuisine, address, ownerId, lat = 23.7937, lng = 90.4066 }) {
  const parsedLat = Number.isFinite(Number(lat)) ? Number(lat) : 23.7937;
  const parsedLng = Number.isFinite(Number(lng)) ? Number(lng) : 90.4066;
  if (isMongoConnected()) {
    const doc = await Restaurant.create({
      ownerId: String(ownerId),
      name: String(name).trim(),
      cuisine: String(cuisine || 'General').trim(),
      address: String(address || '').trim(),
      lat: parsedLat,
      lng: parsedLng,
      isOpen: true,
    });
    return serializeDoc(doc);
  }
  const now = new Date().toISOString();
  const restaurant = {
    _id: mockDb.generateObjectId(),
    ownerId,
    name: String(name).trim(),
    cuisine: String(cuisine || 'General').trim(),
    address: String(address || '').trim(),
    lat: parsedLat,
    lng: parsedLng,
    isOpen: true,
    createdAt: now,
    updatedAt: now,
  };
  mockDb.restaurants.unshift(restaurant);
  return restaurant;
}

async function updateRestaurant(id, updates) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const patch = {};
    if (updates.name !== undefined) patch.name = String(updates.name).trim();
    if (updates.cuisine !== undefined) patch.cuisine = String(updates.cuisine).trim();
    if (updates.address !== undefined) patch.address = String(updates.address).trim();
    if (updates.lat !== undefined && Number.isFinite(Number(updates.lat))) patch.lat = Number(updates.lat);
    if (updates.lng !== undefined && Number.isFinite(Number(updates.lng))) patch.lng = Number(updates.lng);
    if (updates.isOpen !== undefined) patch.isOpen = Boolean(updates.isOpen);
    const doc = await Restaurant.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
    return serializeDoc(doc);
  }
  const restaurant = mockDb.restaurants.find((r) => r._id === id);
  if (!restaurant) return null;
  if (updates.name !== undefined) restaurant.name = String(updates.name).trim();
  if (updates.cuisine !== undefined) restaurant.cuisine = String(updates.cuisine).trim();
  if (updates.address !== undefined) restaurant.address = String(updates.address).trim();
  if (updates.lat !== undefined && Number.isFinite(Number(updates.lat))) restaurant.lat = Number(updates.lat);
  if (updates.lng !== undefined && Number.isFinite(Number(updates.lng))) restaurant.lng = Number(updates.lng);
  if (updates.isOpen !== undefined) restaurant.isOpen = Boolean(updates.isOpen);
  restaurant.updatedAt = new Date().toISOString();
  return restaurant;
}

async function create(foodData) {
  const stock = Math.max(0, parseInt(foodData.stock, 10) || 0);
  if (isMongoConnected()) {
    const doc = await Food.create({
      restaurantId: String(foodData.restaurantId),
      restaurantName: foodData.restaurantName,
      name: foodData.name.trim(),
      category: foodData.category.trim(),
      description: String(foodData.description || '').trim(),
      price: Number(foodData.price) || 0,
      stock,
      image: String(foodData.image || '').trim(),
      isAvailable: stock > 0 && foodData.isAvailable !== false,
      isFeatured: Boolean(foodData.isFeatured),
      prepTimeMinutes: Math.max(1, parseInt(foodData.prepTimeMinutes, 10) || 15),
    });
    return serializeDoc(doc);
  }
  const now = new Date().toISOString();
  const food = {
    _id: mockDb.generateObjectId(),
    restaurantId: foodData.restaurantId,
    restaurantName: foodData.restaurantName,
    name: foodData.name.trim(),
    category: foodData.category.trim(),
    description: String(foodData.description || '').trim(),
    price: Number(foodData.price) || 0,
    stock,
    image: String(foodData.image || '').trim(),
    isAvailable: stock > 0 && foodData.isAvailable !== false,
    isFeatured: Boolean(foodData.isFeatured),
    prepTimeMinutes: Math.max(1, parseInt(foodData.prepTimeMinutes, 10) || 15),
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  mockDb.foods.unshift(food);
  return food;
}

async function update(id, updates) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const food = await Food.findById(id);
    if (!food) return null;
    const previousStock = food.stock;

    if (updates.name !== undefined) food.name = String(updates.name).trim();
    if (updates.category !== undefined) food.category = String(updates.category).trim();
    if (updates.description !== undefined) food.description = String(updates.description).trim();
    if (updates.price !== undefined) food.price = Math.max(0, Number(updates.price) || 0);
    if (updates.image !== undefined) food.image = String(updates.image).trim();
    if (updates.prepTimeMinutes !== undefined) {
      food.prepTimeMinutes = Math.max(1, parseInt(updates.prepTimeMinutes, 10) || 15);
    }
    if (updates.isFeatured !== undefined) food.isFeatured = Boolean(updates.isFeatured);

    if (updates.stock !== undefined) {
      const nextStock = Math.max(0, parseInt(updates.stock, 10) || 0);
      food.stock = nextStock;
      if (nextStock === 0) {
        food.isAvailable = false;
      } else if (previousStock === 0 && updates.isAvailable === undefined) {
        food.isAvailable = true;
      }
    }

    if (updates.isAvailable !== undefined) {
      food.isAvailable = food.stock > 0 ? Boolean(updates.isAvailable) : false;
    }

    await food.save();
    return serializeDoc(food);
  }

  const food = mockDb.foods.find((item) => item._id === id);
  if (!food) return null;

  const previousStock = food.stock;

  if (updates.name !== undefined) food.name = String(updates.name).trim();
  if (updates.category !== undefined) food.category = String(updates.category).trim();
  if (updates.description !== undefined) food.description = String(updates.description).trim();
  if (updates.price !== undefined) food.price = Math.max(0, Number(updates.price) || 0);
  if (updates.image !== undefined) food.image = String(updates.image).trim();
  if (updates.prepTimeMinutes !== undefined) {
    food.prepTimeMinutes = Math.max(1, parseInt(updates.prepTimeMinutes, 10) || 15);
  }
  if (updates.isFeatured !== undefined) food.isFeatured = Boolean(updates.isFeatured);

  if (updates.stock !== undefined) {
    const nextStock = Math.max(0, parseInt(updates.stock, 10) || 0);
    food.stock = nextStock;
    if (nextStock === 0) {
      food.isAvailable = false;
    } else if (previousStock === 0 && updates.isAvailable === undefined) {
      food.isAvailable = true;
    }
  }

  if (updates.isAvailable !== undefined) {
    food.isAvailable = food.stock > 0 ? Boolean(updates.isAvailable) : false;
  }

  food.updatedAt = new Date().toISOString();
  return food;
}

async function decrementStock(items) {
  if (isMongoConnected()) {
    const updatedFoods = [];
    for (const { foodId, quantity } of items) {
      if (!isValidObjectId(foodId)) continue;
      const food = await Food.findById(foodId);
      if (!food) continue;
      food.stock = Math.max(0, (Number(food.stock) || 0) - quantity);
      if (food.stock === 0) {
        food.isAvailable = false;
      }
      await food.save();
      updatedFoods.push(serializeDoc(food));
    }
    return updatedFoods;
  }

  const now = new Date().toISOString();
  const updatedFoods = [];
  for (const { foodId, quantity } of items) {
    const food = mockDb.foods.find((item) => item._id === foodId);
    if (!food) continue;
    food.stock = Math.max(0, (Number(food.stock) || 0) - quantity);
    if (food.stock === 0) {
      food.isAvailable = false;
    }
    food.updatedAt = now;
    updatedFoods.push(food);
  }
  return updatedFoods;
}

async function remove(id) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const deleted = await Food.findByIdAndDelete(id).lean();
    return serializeDoc(deleted);
  }
  const idx = mockDb.foods.findIndex((item) => item._id === id);
  if (idx === -1) return null;
  const [deleted] = mockDb.foods.splice(idx, 1);
  return deleted;
}

async function getCategories() {
  if (isMongoConnected()) {
    const cats = await Food.distinct('category');
    return cats;
  }
  const categories = [...new Set(mockDb.foods.map((item) => item.category))];
  return categories;
}

async function recalculateRating(foodId) {
  if (isMongoConnected()) {
    if (!isValidObjectId(foodId)) return null;
    const itemReviews = await Review.find({ foodId: String(foodId) }).lean();
    const ratingCount = itemReviews.length;
    const ratingAvg =
      ratingCount === 0
        ? 0
        : Number((itemReviews.reduce((acc, r) => acc + r.rating, 0) / ratingCount).toFixed(1));
    const updated = await Food.findByIdAndUpdate(
      foodId,
      { $set: { ratingAvg, ratingCount } },
      { new: true }
    ).lean();
    return serializeDoc(updated);
  }
  return mockDb.recalculateFoodRating(foodId);
}

module.exports = {
  findAll,
  findById,
  findByIds,
  findByRestaurantIds,
  findRestaurantsByOwner,
  findAllRestaurants,
  createRestaurant,
  updateRestaurant,
  create,
  update,
  decrementStock,
  remove,
  getCategories,
  recalculateRating,
};
