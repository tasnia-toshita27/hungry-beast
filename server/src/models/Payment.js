const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, index: true },
    customerId: { type: String, required: true },
    provider: { type: String, default: 'sslcommerz_sandbox' },
    method: { type: String, required: true },
    accountMasked: { type: String, default: '' },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'BDT' },
    status: { type: String, enum: ['paid', 'failed', 'cancelled'], required: true },
    transactionRef: { type: String, required: true, index: true },
    valId: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
