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

module.exports = { listFoods, getFoodById };
