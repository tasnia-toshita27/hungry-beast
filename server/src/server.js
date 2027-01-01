const app = require('./app');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const { seedIfEmpty } = require('./scripts/seedMongo');

async function startServer() {
  try {
    await connectDB();
    await seedIfEmpty();
  } catch (err) {
    console.error('[Server] Startup DB error:', err.message);
    process.exit(1);
  }

  app.listen(env.port, () => {
    console.log(`[Server] HungryBeast API running on http://localhost:${env.port}`);
    console.log(`[Server] Health check: http://localhost:${env.port}/api/health`);
  });
}

startServer();
