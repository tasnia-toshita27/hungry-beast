const express = require('express');
const ownerController = require('../controllers/ownerController');
const { protect, allowRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, allowRoles('restaurant_owner', 'admin'));

router.get('/dashboard', ownerController.getDashboard);
router.post('/upload', ownerController.uploadFoodImage);
router.post('/foods', ownerController.createFood);
router.patch('/foods/:id', ownerController.updateFood);
router.delete('/foods/:id', ownerController.deleteFood);
router.patch('/orders/:id/status', ownerController.updateOrderStatus);

module.exports = router;
