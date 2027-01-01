const mongoose = require('mongoose');

const restaurantSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    cuisine: { type: String, default: 'General', trim: true },
    address: { type: String, required: true, trim: true },
    lat: { type: Number, default: 23.7937 },
    lng: { type: Number, default: 90.4066 },
    isOpen: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Restaurant || mongoose.model('Restaurant', restaurantSchema);
