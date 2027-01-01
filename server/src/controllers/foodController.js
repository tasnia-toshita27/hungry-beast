const foodRepository = require('../repositories/foodRepository');
const reviewRepository = require('../repositories/reviewRepository');

async function listFoods(req, res, next) {
  try {
    const { search, category, sort, featured } = req.query;
    const [foods, categories] = await Promise.all([
      foodRepository.findAll({ search, category, sort, featured }),
      foodRepository.getCategories(),
    ]);

    return res.json({
      foods,
      categories,
      total: foods.length,
    });
  } catch (error) {
    return next(error);
  }
}

const DEFAULT_RESTAURANT_COORDS = {
  'Hearth & Bun': { lat: 23.7937, lng: 90.4066 },
  'Forno Bianco': { lat: 23.7925, lng: 90.4152 },
  'Saffron Bowl Co.': { lat: 23.7511, lng: 90.3736 },
  'Atelier Sweet & Brew': { lat: 23.8685, lng: 90.3995 },
};

async function listRestaurantsWithFoods(req, res, next) {
  try {
    const [restaurants, foods] = await Promise.all([
      foodRepository.findAllRestaurants(),
      foodRepository.findAll(),
    ]);

    const enriched = restaurants.map((r) => {
      const restFoods = foods.filter((f) => f.restaurantId === r._id);
      const availableFoods = restFoods.filter((f) => f.isAvailable && (Number(f.stock) || 0) > 0);
      const fallback = DEFAULT_RESTAURANT_COORDS[r.name] || { lat: 23.7937, lng: 90.4066 };
      const hasCoord = (v) =>
        v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
      return {
        ...r,
        lat: hasCoord(r.lat) ? Number(r.lat) : fallback.lat,
        lng: hasCoord(r.lng) ? Number(r.lng) : fallback.lng,
        totalDishes: restFoods.length,
        availableDishes: availableFoods.length,
        foods: restFoods,
      };
    });

    return res.json({ restaurants: enriched });
  } catch (error) {
    return next(error);
  }
}

async function getFoodById(req, res, next) {
  try {
    const food = await foodRepository.findById(req.params.id);
    if (!food) {
      return res.status(404).json({ message: 'Food item not found.' });
    }

    const reviews = await reviewRepository.findByFoodId(food._id);
    return res.json({ food, reviews });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listFoods, listRestaurantsWithFoods, getFoodById };
