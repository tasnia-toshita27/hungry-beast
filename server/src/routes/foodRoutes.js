const express = require('express');
const foodController = require('../controllers/foodController');

const router = express.Router();

router.get('/', foodController.listFoods);
router.get('/restaurants', foodController.listRestaurantsWithFoods);
router.get('/:id', foodController.getFoodById);

module.exports = router;
