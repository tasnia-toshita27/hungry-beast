const dns = require('dns');
const mongoose = require('mongoose');
const env = require('./env');

// Prevent Windows local DNS resolvers from rejecting MongoDB Atlas SRV lookups
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch {
  // ignore if environment restricts dns.setServers
}

let usingMongo = false;

function isMongoConnected() {
  return usingMongo && mongoose.connection.readyState === 1;
}

async function connectDB({ strict = false } = {}) {
  if (env.dbMode !== 'mongodb' || !env.mongodbUri) {
    usingMongo = false;
    console.log('[DB] Running in in-memory mode (mockDb).');
    return { mode: 'memory', connected: true };
  }

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 8000,
    });
    usingMongo = true;
    console.log(`[DB] Connected to MongoDB Atlas (${mongoose.connection.name}).`);
    return { mode: 'mongodb', connected: true };
  } catch (error) {
    usingMongo = false;
    console.error('[DB] Failed to connect to MongoDB Atlas:', error.message);
    if (strict) {
      throw error;
    }
    console.warn(
      '[DB] Falling back to in-memory mockDb. Whitelist your IP (or 0.0.0.0/0) in MongoDB Atlas Network Access and restart to use Atlas.'
    );
    return { mode: 'memory', connected: false, error: error.message };
  }
}

module.exports = { connectDB, isMongoConnected };
