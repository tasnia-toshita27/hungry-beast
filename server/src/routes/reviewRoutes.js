const express = require('express');
const reviewController = require('../controllers/reviewController');
const { protect, allowRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', reviewController.listReviews);
router.post('/', protect, allowRoles('customer'), reviewController.createReview);
router.post('/rider', protect, allowRoles('customer'), reviewController.createRiderReview);

module.exports = router;
