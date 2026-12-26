const offerRepository = require('../repositories/offerRepository');

const DURATION_MULTIPLIERS_MS = {
  minutes: 60 * 1000,
  hours: 60 * 60 * 1000,
  days: 24 * 60 * 60 * 1000,
};

function computeExpiryFromDuration(durationValue, durationUnit = 'days') {
  const unit = String(durationUnit || 'days').toLowerCase();
  const multiplier = DURATION_MULTIPLIERS_MS[unit];
  if (!multiplier) {
    const err = new Error('Duration unit must be minutes, hours, or days.');
    err.statusCode = 400;
    throw err;
  }

  const value = Number(durationValue);
  if (!Number.isFinite(value) || value <= 0) {
    const err = new Error('Duration value must be a positive number.');
    err.statusCode = 400;
    throw err;
  }

  return {
    durationValue: value,
    durationUnit: unit,
    expiresAt: new Date(Date.now() + value * multiplier).toISOString(),
  };
}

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

async function createValidatedOffer(payload, createdBy = null) {
  const {
    code,
    title,
    description = '',
    discountType = 'percentage',
    discountValue,
    maxDiscount,
    minOrderAmount = 0,
    durationValue = 7,
    durationUnit = 'days',
    expiresAt,
  } = payload || {};

  if (!code || !String(code).trim() || !title || !String(title).trim()) {
    const err = new Error('Promo code and title are required.');
    err.statusCode = 400;
    throw err;
  }

  const numericValue = Number(discountValue);
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    const err = new Error('Discount value must be greater than 0.');
    err.statusCode = 400;
    throw err;
  }

  if (discountType === 'percentage' && numericValue > 90) {
    const err = new Error('Percentage discount cannot exceed 90%.');
    err.statusCode = 400;
    throw err;
  }

  const existing = await offerRepository.findByCode(code);
  if (existing) {
    const err = new Error(`Promo code "${existing.code}" already exists.`);
    err.statusCode = 409;
    throw err;
  }

  const timing = expiresAt
    ? {
        expiresAt,
        durationValue: Number(durationValue) || 7,
        durationUnit: durationUnit || 'days',
      }
    : computeExpiryFromDuration(durationValue, durationUnit);

  return offerRepository.create({
    code,
    title,
    description,
    discountType,
    discountValue: numericValue,
    maxDiscount: discountType === 'flat' ? numericValue : Number(maxDiscount) || numericValue,
    minOrderAmount: Math.max(0, Number(minOrderAmount) || 0),
    durationValue: timing.durationValue,
    durationUnit: timing.durationUnit,
    expiresAt: timing.expiresAt,
    createdBy,
  });
}

async function updateValidatedOffer(id, payload = {}) {
  const existing = await offerRepository.findById(id);
  if (!existing) {
    const err = new Error('Promo offer not found.');
    err.statusCode = 404;
    throw err;
  }

  const updates = {};

  if (payload.code !== undefined) {
    const normalized = String(payload.code).trim().toUpperCase();
    if (!normalized) {
      const err = new Error('Promo code cannot be empty.');
      err.statusCode = 400;
      throw err;
    }
    const conflict = await offerRepository.findByCode(normalized);
    if (conflict && conflict._id !== id) {
      const err = new Error(`Promo code "${normalized}" already exists.`);
      err.statusCode = 409;
      throw err;
    }
    updates.code = normalized;
  }

  if (payload.title !== undefined) {
    if (!String(payload.title).trim()) {
      const err = new Error('Promo title cannot be empty.');
      err.statusCode = 400;
      throw err;
    }
    updates.title = payload.title;
  }

  if (payload.description !== undefined) updates.description = payload.description;
  if (payload.discountType !== undefined) updates.discountType = payload.discountType;

  const effectiveType = updates.discountType || existing.discountType;
  if (payload.discountValue !== undefined) {
    const numericValue = Number(payload.discountValue);
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      const err = new Error('Discount value must be greater than 0.');
      err.statusCode = 400;
      throw err;
    }
    if (effectiveType === 'percentage' && numericValue > 90) {
      const err = new Error('Percentage discount cannot exceed 90%.');
      err.statusCode = 400;
      throw err;
    }
    updates.discountValue = numericValue;
  }

  if (payload.maxDiscount !== undefined) {
    updates.maxDiscount =
      effectiveType === 'flat'
        ? updates.discountValue ?? existing.discountValue
        : Math.max(1, Number(payload.maxDiscount) || existing.maxDiscount);
  } else if (effectiveType === 'flat' && updates.discountValue !== undefined) {
    updates.maxDiscount = updates.discountValue;
  }

  if (payload.minOrderAmount !== undefined) {
    updates.minOrderAmount = Math.max(0, Number(payload.minOrderAmount) || 0);
  }

  if (payload.isActive !== undefined) {
    updates.isActive = Boolean(payload.isActive);
  }

  if (payload.durationValue !== undefined || payload.durationUnit !== undefined) {
    const timing = computeExpiryFromDuration(
      payload.durationValue ?? existing.durationValue ?? 7,
      payload.durationUnit ?? existing.durationUnit ?? 'days'
    );
    updates.durationValue = timing.durationValue;
    updates.durationUnit = timing.durationUnit;
    updates.expiresAt = timing.expiresAt;
  } else if (payload.expiresAt !== undefined) {
    updates.expiresAt = payload.expiresAt;
  }

  return offerRepository.update(id, updates);
}

module.exports = {
  computeExpiryFromDuration,
  validateAndCalculateOffer,
  createValidatedOffer,
  updateValidatedOffer,
};
