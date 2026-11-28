require('dotenv').config();

const env = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  jwtSecret: process.env.JWT_SECRET || 'hungrybeast_dev_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  dbMode: process.env.DB_MODE || 'memory',
  mongodbUri: process.env.MONGODB_URI || '',
  paymentProvider: process.env.PAYMENT_PROVIDER || 'demo',
};

module.exports = env;
