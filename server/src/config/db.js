const env = require('./env');

/**
 * Database connection bootstrap.
 * Phase 1 uses the in-memory mockDb (DB_MODE=memory).
 * In Phase 2, install `mongoose`, set MONGODB_URI in .env, and swap the
 * repository layer implementations to use Mongoose models without changing
 * controllers or routes.
 */
async function connectDB() {
  if (env.dbMode !== 'mongodb' || !env.mongodbUri) {
    console.log('[DB] Running in Phase 1 in-memory mode (mockDb).');
    return { mode: 'memory', connected: true };
  }

  try {
    // Phase 2 drop-in:
    // const mongoose = require('mongoose');
    // await mongoose.connect(env.mongodbUri);
    console.log(`[DB] MongoDB URI configured (${env.mongodbUri}).`);
    return { mode: 'mongodb', connected: true };
  } catch (error) {
    console.error('[DB] Failed to connect to MongoDB:', error.message);
    process.exit(1);
  }
}

module.exports = { connectDB };
