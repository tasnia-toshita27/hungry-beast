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

async function updateRole(id, role) {
  const user = mockDb.users.find((u) => u._id === id);
  if (!user) return null;
  user.role = role;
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
  updateRole,
  create,
  sanitizeUser,
};
