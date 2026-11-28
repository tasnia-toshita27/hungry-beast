const offerRepository = require('../repositories/offerRepository');
const { validateAndCalculateOffer } = require('../services/offerService');

async function listActiveOffers(req, res, next) {
  try {
    const offers = await offerRepository.findActive();
    return res.json({ offers });
  } catch (error) {
    return next(error);
  }
}

async function validateOffer(req, res, next) {
  try {
    const { code, subtotal } = req.body;
    const result = await validateAndCalculateOffer(code, subtotal);

    if (!result.valid) {
      return res.status(400).json({ valid: false, message: result.message });
    }

    return res.json({
      valid: true,
      code: result.offer.code,
      title: result.offer.title,
      discount: result.discount,
      message: result.message,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listActiveOffers, validateOffer };
