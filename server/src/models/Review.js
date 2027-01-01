const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    foodId: { type: String, required: true, index: true },
    orderId: { type: String, required: true, index: true },
    customerId: { type: String, required: true },
    customerName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Review || mongoose.model('Review', reviewSchema);
