const express = require('express');
const offerController = require('../controllers/offerController');

const router = express.Router();

router.get('/', offerController.listActiveOffers);
router.post('/validate', offerController.validateOffer);

module.exports = router;
