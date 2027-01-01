const mongoose = require('mongoose');
const { connectDB, isMongoConnected } = require('../config/db');
const mockDb = require('../data/mockDb');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Food = require('../models/Food');
const Offer = require('../models/Offer');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Review = require('../models/Review');
const RiderReview = require('../models/RiderReview');

function toObjectId(id) {
  return new mongoose.Types.ObjectId(id);
}

async function seedIfEmpty() {
  if (!isMongoConnected()) return { skipped: true };

  const userCount = await User.countDocuments();
  const foodCount = await Food.countDocuments();
  if (userCount > 0 && foodCount > 0) {
    return { skipped: true, reason: 'already_populated' };
  }

  return migrateMockDataToMongo({ force: false });
}

async function migrateMockDataToMongo({ force = false } = {}) {
  if (!isMongoConnected()) {
    throw new Error('MongoDB is not connected.');
  }

  if (force) {
    await Promise.all([
      User.deleteMany({}),
      Restaurant.deleteMany({}),
      Food.deleteMany({}),
      Offer.deleteMany({}),
      Order.deleteMany({}),
      Payment.deleteMany({}),
      Review.deleteMany({}),
      RiderReview.deleteMany({}),
    ]);
  }

  const upsertAll = async (Model, docs) => {
    let inserted = 0;
    for (const item of docs) {
      const { _id, ...rest } = item;
      const oid = toObjectId(_id);
      const exists = await Model.exists({ _id: oid });
      if (!exists) {
        await Model.create({ _id: oid, ...rest });
        inserted += 1;
      }
    }
    return inserted;
  };

  const summary = {
    users: await upsertAll(User, mockDb.users),
    restaurants: await upsertAll(Restaurant, mockDb.restaurants),
    foods: await upsertAll(Food, mockDb.foods),
    offers: await upsertAll(Offer, mockDb.offers),
    orders: await upsertAll(Order, mockDb.orders),
    payments: await upsertAll(Payment, mockDb.payments),
    reviews: await upsertAll(Review, mockDb.reviews),
    riderReviews: await upsertAll(RiderReview, mockDb.riderReviews),
  };

  console.log('[Seed] Migrated mock data into MongoDB Atlas:', summary);
  return summary;
}

if (require.main === module) {
  const force = process.argv.includes('--force');
  connectDB()
    .then(() => migrateMockDataToMongo({ force }))
    .then(() => {
      console.log('[Seed] Migration complete.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seed] Migration failed:', err);
      process.exit(1);
    });
}

module.exports = { seedIfEmpty, migrateMockDataToMongo };
