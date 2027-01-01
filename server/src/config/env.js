const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const env = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  serverUrl: process.env.SERVER_URL || 'http://localhost:5000',
  jwtSecret: process.env.JWT_SECRET || 'hungrybeast_dev_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  dbMode: process.env.DB_MODE || (process.env.MONGODB_URI ? 'mongodb' : 'memory'),
  mongodbUri: process.env.MONGODB_URI || '',
  paymentProvider: process.env.PAYMENT_PROVIDER || 'sslcommerz',
  sslcommerzIsLive: process.env.SSLCOMMERZ_IS_LIVE === 'true',
  sslcommerzStoreId: process.env.SSLCOMMERZ_STORE_ID || '',
  sslcommerzStorePasswd: process.env.SSLCOMMERZ_STORE_PASSWD || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
};

module.exports = env;
