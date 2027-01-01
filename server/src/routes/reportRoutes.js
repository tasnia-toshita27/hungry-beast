const express = require('express');
const reportController = require('../controllers/reportController');
const { protect, allowRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);
router.post(
  '/',
  allowRoles('customer', 'rider', 'restaurant_owner', 'admin'),
  reportController.createReport
);
router.get('/my', reportController.listMyReports);

module.exports = router;
