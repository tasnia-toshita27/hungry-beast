const mockDb = require('../data/mockDb');

async function findActive() {
  const now = Date.now();
  return mockDb.offers.filter(
    (offer) => offer.isActive && new Date(offer.expiresAt).getTime() > now
  );
}

async function findByCode(code) {
  const normalized = String(code || '').trim().toUpperCase();
  return mockDb.offers.find((offer) => offer.code.toUpperCase() === normalized) || null;
}

module.exports = {
  findActive,
  findByCode,
};
