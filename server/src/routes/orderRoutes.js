const express = require('express');
const orderController = require('../controllers/orderController');
const { protect, allowRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.post('/', allowRoles('customer'), orderController.createOrder);
router.get('/', allowRoles('customer', 'admin'), orderController.listMyOrders);
router.get('/:id', allowRoles('customer', 'admin'), orderController.getOrderById);
router.patch(
  '/:id/advance-demo',
  allowRoles('customer', 'admin'),
  orderController.advanceOrderStatusDemo
);

module.exports = router;
