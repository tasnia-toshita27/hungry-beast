const express = require('express');
const adminController = require('../controllers/adminController');
const { protect, allowRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, allowRoles('admin'));

router.get('/dashboard', adminController.getDashboard);
router.patch('/users/:id/role', adminController.updateUserRole);
router.patch('/users/:id/status', adminController.updateUserStatus);
router.patch('/reports/:id/action', adminController.handleReportAction);
router.post('/restaurants', adminController.createRestaurant);
router.patch('/restaurants/:id', adminController.updateRestaurant);
router.post('/offers', adminController.createOffer);
router.patch('/offers/:id', adminController.updateOffer);
router.delete('/offers/:id', adminController.deleteOffer);
router.patch('/orders/:id/status', adminController.updateOrderStatus);

module.exports = router;
