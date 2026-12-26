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
router.patch('/orders/:id/assign-rider', ownerController.assignRiderToOrder);
router.post('/offers', ownerController.createOffer);
router.patch('/offers/:id', ownerController.updateOffer);
router.delete('/offers/:id', ownerController.deleteOffer);

module.exports = router;
