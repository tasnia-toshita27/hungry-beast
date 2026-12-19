const mockDb = require('../data/mockDb');

async function findAll({ search = '', category = '', sort = '', featured = '' } = {}) {
  let results = [...mockDb.foods];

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
  return mockDb.foods.find((item) => item._id === id) || null;
}

async function findByIds(ids) {
  const idSet = new Set(ids);
  return mockDb.foods.filter((item) => idSet.has(item._id));
}

async function findByRestaurantIds(restaurantIds) {
  const idSet = new Set(restaurantIds);
  return mockDb.foods
    .filter((item) => idSet.has(item.restaurantId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findRestaurantsByOwner(ownerId) {
  return mockDb.restaurants.filter((r) => r.ownerId === ownerId);
}

async function findAllRestaurants() {
  return [...mockDb.restaurants].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function createRestaurant({ name, cuisine, address, ownerId }) {
  const now = new Date().toISOString();
  const restaurant = {
    _id: mockDb.generateObjectId(),
    ownerId,
    name: String(name).trim(),
    cuisine: String(cuisine || 'General').trim(),
    address: String(address || '').trim(),
    isOpen: true,
    createdAt: now,
    updatedAt: now,
  };
  mockDb.restaurants.unshift(restaurant);
  return restaurant;
}

async function updateRestaurant(id, updates) {
  const restaurant = mockDb.restaurants.find((r) => r._id === id);
  if (!restaurant) return null;
  if (updates.name !== undefined) restaurant.name = String(updates.name).trim();
  if (updates.cuisine !== undefined) restaurant.cuisine = String(updates.cuisine).trim();
  if (updates.address !== undefined) restaurant.address = String(updates.address).trim();
  if (updates.isOpen !== undefined) restaurant.isOpen = Boolean(updates.isOpen);
  restaurant.updatedAt = new Date().toISOString();
  return restaurant;
}

async function create(foodData) {
  const now = new Date().toISOString();
  const stock = Math.max(0, parseInt(foodData.stock, 10) || 0);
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
  const idx = mockDb.foods.findIndex((item) => item._id === id);
  if (idx === -1) return null;
  const [deleted] = mockDb.foods.splice(idx, 1);
  return deleted;
}

async function getCategories() {
  const categories = [...new Set(mockDb.foods.map((item) => item.category))];
  return categories;
}

async function recalculateRating(foodId) {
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
