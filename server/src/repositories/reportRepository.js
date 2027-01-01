const mockDb = require('../data/mockDb');
const { isMongoConnected } = require('../config/db');
const Report = require('../models/Report');
const { serializeDoc, isValidObjectId } = require('./mongoHelpers');

async function create(reportData) {
  if (isMongoConnected()) {
    const doc = await Report.create({
      ...reportData,
      reporterId: String(reportData.reporterId),
      targetId: String(reportData.targetId),
      targetUserId: String(reportData.targetUserId || ''),
    });
    return serializeDoc(doc);
  }
  const now = new Date().toISOString();
  const report = {
    _id: mockDb.generateObjectId(),
    status: 'open',
    adminNote: '',
    actionTaken: '',
    resolvedBy: '',
    resolvedAt: null,
    ...reportData,
    createdAt: now,
    updatedAt: now,
  };
  mockDb.reports.unshift(report);
  return report;
}

async function findAll() {
  if (isMongoConnected()) {
    const docs = await Report.find().sort({ createdAt: -1 }).lean();
    return docs.map(serializeDoc);
  }
  return [...mockDb.reports].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findByReporter(reporterId) {
  if (isMongoConnected()) {
    const docs = await Report.find({ reporterId: String(reporterId) })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(serializeDoc);
  }
  return mockDb.reports
    .filter((r) => r.reporterId === reporterId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function findById(id) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const doc = await Report.findById(id).lean();
    return serializeDoc(doc);
  }
  return mockDb.reports.find((r) => r._id === id) || null;
}

async function update(id, updates) {
  if (isMongoConnected()) {
    if (!isValidObjectId(id)) return null;
    const doc = await Report.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
    return serializeDoc(doc);
  }
  const report = mockDb.reports.find((r) => r._id === id);
  if (!report) return null;
  Object.assign(report, updates, { updatedAt: new Date().toISOString() });
  return report;
}

module.exports = {
  create,
  findAll,
  findByReporter,
  findById,
  update,
};
