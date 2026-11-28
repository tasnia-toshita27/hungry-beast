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
  getCategories,
  recalculateRating,
};
