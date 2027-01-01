const mockDb = require('../data/mockDb');
const { isMongoConnected } = require('../config/db');
const User = require('../models/User');
const Review = require('../models/Review');
const RiderReview = require('../models/RiderReview');
const { serializeDoc, isValidObjectId } = require('./mongoHelpers');

function sanitizeUser(user) {
  if (!user) return null;
  const plain = serializeDoc(user);
  const { passwordHash, ...safeUser } = plain;
  return safeUser;
}

async function findByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (isMongoConnected()) {
    const doc = await User.findOne({ email: normalized }).lean();
    return serializeDoc(doc);
  }
  return mockDb.users.find((u) => u.email.toLowerCase() === normalized) || null;
}

async function findById(id) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const doc = await User.findById(id).lean();
    return sanitizeUser(doc);
  }
  const user = mockDb.users.find((u) => u._id === id) || null;
  return sanitizeUser(user);
}

async function findAll() {
  if (isMongoConnected()) {
    const docs = await User.find().sort({ createdAt: -1 }).lean();
    return docs.map(sanitizeUser);
  }
  return mockDb.users
    .map(sanitizeUser)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findAvailableRiders() {
  if (isMongoConnected()) {
    const docs = await User.find({
      role: 'rider',
      isAvailable: { $ne: false },
      isBlocked: { $ne: true },
    })
      .sort({ distanceKm: 1 })
      .lean();
    return docs.map(sanitizeUser);
  }
  return mockDb.users
    .filter((u) => u.role === 'rider' && u.isAvailable !== false && !u.isBlocked)
    .map(sanitizeUser)
    .sort((a, b) => (a.distanceKm || 2) - (b.distanceKm || 2));
}

async function updateRiderAvailability(id, isAvailable) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const doc = await User.findOneAndUpdate(
      { _id: id, role: 'rider' },
      { $set: { isAvailable: Boolean(isAvailable) } },
      { new: true }
    ).lean();
    return sanitizeUser(doc);
  }
  const user = mockDb.users.find((u) => u._id === id && u.role === 'rider');
  if (!user) return null;
  user.isAvailable = Boolean(isAvailable);
  user.updatedAt = new Date().toISOString();
  return sanitizeUser(user);
}

async function recalculateRiderRating(riderId) {
  if (isMongoConnected()) {
    if (!isValidObjectId(riderId)) return null;
    const reviews = await RiderReview.find({ riderId: String(riderId) }).lean();
    const ratingCount = reviews.length;
    const ratingAvg =
      ratingCount === 0
        ? 0
        : Number((reviews.reduce((acc, r) => acc + r.rating, 0) / ratingCount).toFixed(1));
    const updated = await User.findByIdAndUpdate(
      riderId,
      { $set: { ratingAvg, ratingCount } },
      { new: true }
    ).lean();
    return sanitizeUser(updated);
  }
  const rider = mockDb.recalculateRiderRating(riderId);
  return sanitizeUser(rider);
}

async function updateRole(id, role) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const current = await User.findById(id).lean();
    if (!current) return null;
    const patch = { role };
    if (role === 'rider' && !current.zone) {
      patch.isAvailable = true;
      patch.zone = 'Dhaka Central';
      patch.vehicleType = 'Motorbike';
      patch.distanceKm = 1.5;
    }
    const updated = await User.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
    return sanitizeUser(updated);
  }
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

async function findRawById(id) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const doc = await User.findById(id).lean();
    return serializeDoc(doc);
  }
  return mockDb.users.find((u) => u._id === id) || null;
}

async function updateProfile(id, updates) {
  const allowedFields = [
    'name',
    'phone',
    'defaultAddress',
    'city',
    'zone',
    'vehicleType',
    'vehicleNumber',
    'isAvailable',
    'passwordHash',
  ];
  const patch = {};
  for (const key of allowedFields) {
    if (updates[key] !== undefined) {
      patch[key] =
        typeof updates[key] === 'string' && key !== 'passwordHash'
          ? updates[key].trim()
          : updates[key];
    }
  }

  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const updated = await User.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
    return sanitizeUser(updated);
  }
  const user = mockDb.users.find((u) => u._id === id);
  if (!user) return null;
  Object.assign(user, patch, { updatedAt: new Date().toISOString() });
  return sanitizeUser(user);
}

async function create({
  name,
  email,
  passwordHash,
  role = 'customer',
  phone = '',
  defaultAddress = '',
  city = 'Dhaka',
  zone = '',
  vehicleType = '',
  vehicleNumber = '',
  isAvailable = true,
}) {
  const baseFields = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash,
    role,
    phone: String(phone || '').trim(),
    defaultAddress: String(defaultAddress || '').trim(),
    city: String(city || 'Dhaka').trim(),
    isBlocked: false,
    blockedReason: '',
    blockedAt: null,
    isAvailable: role === 'rider' ? Boolean(isAvailable) : true,
    zone: role === 'rider' ? String(zone || '').trim() : '',
    vehicleType: role === 'rider' ? String(vehicleType || '').trim() : '',
    vehicleNumber: role === 'rider' ? String(vehicleNumber || '').trim() : '',
    distanceKm: role === 'rider' ? 1.4 : 0,
    ratingAvg: 0,
    ratingCount: 0,
  };

  if (isMongoConnected()) {
    const doc = await User.create(baseFields);
    return sanitizeUser(doc);
  }
  const now = new Date().toISOString();
  const user = {
    _id: mockDb.generateObjectId(),
    ...baseFields,
    createdAt: now,
    updatedAt: now,
  };
  mockDb.users.push(user);
  return sanitizeUser(user);
}

async function setBlockedStatus(id, isBlocked, reason = '') {
  const blocked = Boolean(isBlocked);
  const now = new Date().toISOString();
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const patch = {
      isBlocked: blocked,
      blockedReason: blocked ? String(reason || '').trim() : '',
      blockedAt: blocked ? now : null,
    };
    if (blocked) {
      patch.isAvailable = false;
    }
    const updated = await User.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
    return sanitizeUser(updated);
  }
  const user = mockDb.users.find((u) => u._id === id);
  if (!user) return null;
  user.isBlocked = blocked;
  user.blockedReason = blocked ? String(reason || '').trim() : '';
  user.blockedAt = blocked ? now : null;
  if (blocked && user.role === 'rider') {
    user.isAvailable = false;
  }
  user.updatedAt = now;
  return sanitizeUser(user);
}

module.exports = {
  findByEmail,
  findById,
  findRawById,
  findAll,
  findAvailableRiders,
  updateRiderAvailability,
  recalculateRiderRating,
  updateRole,
  setBlockedStatus,
  updateProfile,
  create,
  sanitizeUser,
};
