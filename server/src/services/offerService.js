const offerRepository = require('../repositories/offerRepository');

async function validateAndCalculateOffer(code, subtotal) {
  const normalizedCode = String(code || '').trim().toUpperCase();
  if (!normalizedCode) {
    return { valid: false, message: 'Please enter a promo code.' };
  }

  const offer = await offerRepository.findByCode(normalizedCode);
  if (!offer) {
    return { valid: false, message: `Promo code "${normalizedCode}" was not found.` };
  }

  if (!offer.isActive) {
    return { valid: false, message: 'This promo code is no longer active.' };
  }

  if (new Date(offer.expiresAt).getTime() <= Date.now()) {
    return { valid: false, message: 'This promo code has expired.' };
  }

  const amount = Number(subtotal) || 0;
  if (amount < offer.minOrderAmount) {
    return {
      valid: false,
      message: `Minimum order of ৳${offer.minOrderAmount} is required to use ${offer.code}.`,
    };
  }

  let discount = 0;
  if (offer.discountType === 'percentage') {
    discount = Math.round((amount * offer.discountValue) / 100);
    if (offer.maxDiscount && discount > offer.maxDiscount) {
      discount = offer.maxDiscount;
    }
  } else {
    discount = offer.discountValue;
  }

  discount = Math.min(discount, amount);

  return {
    valid: true,
    offer,
    discount,
    message: `Promo code ${offer.code} applied (-৳${discount}).`,
  };
}

module.exports = { validateAndCalculateOffer };
