const app = require('./app');
const env = require('./config/env');
const { connectDB } = require('./config/db');

async function startServer() {
  await connectDB();

  app.listen(env.port, () => {
    console.log(`[Server] HungryBeast API running on http://localhost:${env.port}`);
    console.log(`[Server] Health check: http://localhost:${env.port}/api/health`);
  });
}

startServer();
