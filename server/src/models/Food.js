const mongoose = require('mongoose');

const foodSchema = new mongoose.Schema(
  {
    restaurantId: { type: String, required: true, index: true },
    restaurantName: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, index: true },
    description: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, default: 0, min: 0 },
    image: { type: String, default: '' },
    isAvailable: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    prepTimeMinutes: { type: Number, default: 15 },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Food || mongoose.model('Food', foodSchema);
