const mongoose = require('mongoose');

function serializeDoc(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  if (plain._id !== undefined) {
    plain._id = String(plain._id);
  }
  if (plain.createdAt instanceof Date) {
    plain.createdAt = plain.createdAt.toISOString();
  }
  if (plain.updatedAt instanceof Date) {
    plain.updatedAt = plain.updatedAt.toISOString();
  }
  if (plain.expiresAt instanceof Date) {
    plain.expiresAt = plain.expiresAt.toISOString();
  }
  delete plain.__v;
  return plain;
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === String(id);
}

module.exports = { serializeDoc, isValidObjectId };
