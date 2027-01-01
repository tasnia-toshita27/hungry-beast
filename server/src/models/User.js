const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['customer', 'restaurant_owner', 'rider', 'admin'],
      default: 'customer',
    },
    phone: { type: String, default: '', trim: true },
    defaultAddress: { type: String, default: '', trim: true },
    city: { type: String, default: 'Dhaka', trim: true },
    isBlocked: { type: Boolean, default: false },
    blockedReason: { type: String, default: '' },
    blockedAt: { type: String, default: null },
    // Rider profile fields
    isAvailable: { type: Boolean, default: true },
    zone: { type: String, default: '' },
    vehicleType: { type: String, default: '' },
    vehicleNumber: { type: String, default: '' },
    distanceKm: { type: Number, default: 1.5 },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
