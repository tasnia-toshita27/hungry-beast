const mockDb = require('../data/mockDb');

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

async function findByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  return mockDb.users.find((u) => u.email.toLowerCase() === normalized) || null;
}

async function findById(id) {
  const user = mockDb.users.find((u) => u._id === id) || null;
  return sanitizeUser(user);
}

async function findAll() {
  return mockDb.users
    .map(sanitizeUser)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findAvailableRiders() {
  return mockDb.users
    .filter((u) => u.role === 'rider' && u.isAvailable !== false)
    .map(sanitizeUser)
    .sort((a, b) => (a.distanceKm || 2) - (b.distanceKm || 2));
}

async function updateRiderAvailability(id, isAvailable) {
  const user = mockDb.users.find((u) => u._id === id && u.role === 'rider');
  if (!user) return null;
  user.isAvailable = Boolean(isAvailable);
  user.updatedAt = new Date().toISOString();
  return sanitizeUser(user);
}

async function recalculateRiderRating(riderId) {
  const rider = mockDb.recalculateRiderRating(riderId);
  return sanitizeUser(rider);
}

async function updateRole(id, role) {
  const user = mockDb.users.find((u) => u._id === id);
  if (!user) return null;
  user.role = role;
  if (role === 'rider' && user.isAvailable === undefined) {
    user.isAvailable = true;
    user.zone = user.zone || 'Dhaka Central';
    user.vehicleType = user.vehicleType || 'Motorbike';
    user.distanceKm = user.distanceKm || 1.5;
    user.ratingAvg = user.ratingAvg || 0;
    user.ratingCount = user.ratingCount || 0;
  }
  user.updatedAt = new Date().toISOString();
  return sanitizeUser(user);
}

async function create({ name, email, passwordHash, role = 'customer', phone = '' }) {
  const now = new Date().toISOString();
  const user = {
    _id: mockDb.generateObjectId(),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash,
    role,
    phone: phone.trim(),
    createdAt: now,
    updatedAt: now,
  };
  mockDb.users.push(user);
  return sanitizeUser(user);
}

module.exports = {
  findByEmail,
  findById,
  findAll,
  findAvailableRiders,
  updateRiderAvailability,
  recalculateRiderRating,
  updateRole,
  create,
  sanitizeUser,
};
