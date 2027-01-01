const mongoose = require('mongoose');

const offerSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    discountType: { type: String, enum: ['percentage', 'flat'], default: 'percentage' },
    discountValue: { type: Number, required: true, min: 1 },
    maxDiscount: { type: Number, default: 0 },
    minOrderAmount: { type: Number, default: 0 },
    durationValue: { type: Number, default: 7 },
    durationUnit: { type: String, enum: ['minutes', 'hours', 'days'], default: 'days' },
    createdBy: { type: mongoose.Schema.Types.Mixed, default: null },
    isActive: { type: Boolean, default: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Offer || mongoose.model('Offer', offerSchema);
