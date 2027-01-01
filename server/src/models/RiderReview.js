const mongoose = require('mongoose');

const riderReviewSchema = new mongoose.Schema(
  {
    riderId: { type: String, required: true, index: true },
    orderId: { type: String, required: true, unique: true },
    customerId: { type: String, required: true },
    customerName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.models.RiderReview || mongoose.model('RiderReview', riderReviewSchema);
