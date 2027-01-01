const mockDb = require('../data/mockDb');
const { isMongoConnected } = require('../config/db');
const Offer = require('../models/Offer');
const { serializeDoc, isValidObjectId } = require('./mongoHelpers');

async function findAll() {
  if (isMongoConnected()) {
    const docs = await Offer.find().sort({ createdAt: -1 }).lean();
    return docs.map(serializeDoc);
  }
  return [...mockDb.offers].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findActive() {
  const now = new Date();
  if (isMongoConnected()) {
    const docs = await Offer.find({ isActive: true, expiresAt: { $gt: now } })
      .sort({ expiresAt: 1 })
      .lean();
    return docs.map(serializeDoc);
  }
  const nowMs = now.getTime();
  return mockDb.offers
    .filter((offer) => offer.isActive && new Date(offer.expiresAt).getTime() > nowMs)
    .sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime());
}

async function findByCode(code) {
  const normalized = String(code || '').trim().toUpperCase();
  if (isMongoConnected()) {
    const doc = await Offer.findOne({ code: normalized }).lean();
    return serializeDoc(doc);
  }
  return mockDb.offers.find((offer) => offer.code.toUpperCase() === normalized) || null;
}

async function findById(id) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const doc = await Offer.findById(id).lean();
    return serializeDoc(doc);
  }
  return mockDb.offers.find((offer) => offer._id === id) || null;
}

async function create(offerData) {
  if (isMongoConnected()) {
    const doc = await Offer.create({
      code: String(offerData.code).trim().toUpperCase(),
      title: String(offerData.title).trim(),
      description: String(offerData.description || '').trim(),
      discountType: offerData.discountType === 'flat' ? 'flat' : 'percentage',
      discountValue: Number(offerData.discountValue) || 0,
      maxDiscount: Number(offerData.maxDiscount) || Number(offerData.discountValue) || 0,
      minOrderAmount: Math.max(0, Number(offerData.minOrderAmount) || 0),
      durationValue: Number(offerData.durationValue) || 7,
      durationUnit: offerData.durationUnit || 'days',
      createdBy: offerData.createdBy || null,
      isActive: offerData.isActive !== false,
      expiresAt: new Date(offerData.expiresAt || Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
    return serializeDoc(doc);
  }
  const now = new Date().toISOString();
  const offer = {
    _id: mockDb.generateObjectId(),
    code: String(offerData.code).trim().toUpperCase(),
    title: String(offerData.title).trim(),
    description: String(offerData.description || '').trim(),
    discountType: offerData.discountType === 'flat' ? 'flat' : 'percentage',
    discountValue: Number(offerData.discountValue) || 0,
    maxDiscount: Number(offerData.maxDiscount) || Number(offerData.discountValue) || 0,
    minOrderAmount: Math.max(0, Number(offerData.minOrderAmount) || 0),
    durationValue: Number(offerData.durationValue) || 7,
    durationUnit: offerData.durationUnit || 'days',
    createdBy: offerData.createdBy || null,
    isActive: offerData.isActive !== false,
    expiresAt: offerData.expiresAt || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: now,
    updatedAt: now,
  };
  mockDb.offers.unshift(offer);
  return offer;
}

async function update(id, updates) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const patch = {};
    if (updates.code !== undefined) patch.code = String(updates.code).trim().toUpperCase();
    if (updates.title !== undefined) patch.title = String(updates.title).trim();
    if (updates.description !== undefined) patch.description = String(updates.description).trim();
    if (updates.discountType !== undefined) {
      patch.discountType = updates.discountType === 'flat' ? 'flat' : 'percentage';
    }
    if (updates.discountValue !== undefined) patch.discountValue = Number(updates.discountValue) || 0;
    if (updates.maxDiscount !== undefined) patch.maxDiscount = Number(updates.maxDiscount) || 0;
    if (updates.minOrderAmount !== undefined) {
      patch.minOrderAmount = Math.max(0, Number(updates.minOrderAmount) || 0);
    }
    if (updates.durationValue !== undefined) patch.durationValue = Number(updates.durationValue);
    if (updates.durationUnit !== undefined) patch.durationUnit = updates.durationUnit;
    if (updates.isActive !== undefined) patch.isActive = Boolean(updates.isActive);
    if (updates.expiresAt !== undefined) patch.expiresAt = new Date(updates.expiresAt);
    const doc = await Offer.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
    return serializeDoc(doc);
  }
  const offer = mockDb.offers.find((o) => o._id === id);
  if (!offer) return null;
  if (updates.code !== undefined) offer.code = String(updates.code).trim().toUpperCase();
  if (updates.title !== undefined) offer.title = String(updates.title).trim();
  if (updates.description !== undefined) offer.description = String(updates.description).trim();
  if (updates.discountType !== undefined) {
    offer.discountType = updates.discountType === 'flat' ? 'flat' : 'percentage';
  }
  if (updates.discountValue !== undefined) offer.discountValue = Number(updates.discountValue) || 0;
  if (updates.maxDiscount !== undefined) offer.maxDiscount = Number(updates.maxDiscount) || 0;
  if (updates.minOrderAmount !== undefined) {
    offer.minOrderAmount = Math.max(0, Number(updates.minOrderAmount) || 0);
  }
  if (updates.durationValue !== undefined) offer.durationValue = Number(updates.durationValue);
  if (updates.durationUnit !== undefined) offer.durationUnit = updates.durationUnit;
  if (updates.isActive !== undefined) offer.isActive = Boolean(updates.isActive);
  if (updates.expiresAt !== undefined) offer.expiresAt = updates.expiresAt;
  offer.updatedAt = new Date().toISOString();
  return offer;
}

async function remove(id) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const deleted = await Offer.findByIdAndDelete(id).lean();
    return serializeDoc(deleted);
  }
  const idx = mockDb.offers.findIndex((o) => o._id === id);
  if (idx === -1) return null;
  const [deleted] = mockDb.offers.splice(idx, 1);
  return deleted;
}

module.exports = {
  findAll,
  findActive,
  findByCode,
  findById,
  create,
  update,
  remove,
};
