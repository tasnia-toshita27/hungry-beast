const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    orderId: { type: String, default: '' },
    orderNumber: { type: String, default: '' },
    reporterId: { type: String, required: true, index: true },
    reporterName: { type: String, required: true },
    reporterRole: {
      type: String,
      enum: ['customer', 'restaurant_owner', 'rider', 'admin'],
      required: true,
    },
    targetType: {
      type: String,
      enum: ['restaurant', 'rider', 'customer'],
      required: true,
    },
    targetId: { type: String, required: true },
    targetUserId: { type: String, default: '' },
    targetName: { type: String, required: true },
    category: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['open', 'resolved', 'dismissed'],
      default: 'open',
      index: true,
    },
    adminNote: { type: String, default: '' },
    actionTaken: { type: String, default: '' },
    resolvedBy: { type: String, default: '' },
    resolvedAt: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Report || mongoose.model('Report', reportSchema);
