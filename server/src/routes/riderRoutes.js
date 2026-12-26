const express = require('express');
const riderController = require('../controllers/riderController');
const { protect, allowRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, allowRoles('rider', 'admin'));

router.get('/dashboard', riderController.getDashboard);
router.patch('/availability', riderController.updateAvailability);
router.post('/tasks/:orderId/accept', riderController.acceptTask);
router.patch('/deliveries/:orderId/deliver', riderController.markDelivered);

module.exports = router;
