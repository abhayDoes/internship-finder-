const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const app = require('./app');
const {
  startJobSyncScheduler,
  stopJobSyncScheduler,
} = require('./jobs/jobSyncScheduler');

let server;

async function startServer() {
  await connectDB();

  server = app.listen(env.PORT, () => {
    console.log(`InternRadar server listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  startJobSyncScheduler();
}

async function shutdown(signal) {
  console.log(`${signal} received, shutting down gracefully...`);
  stopJobSyncScheduler();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
