const mongoose = require('mongoose');
const env = require('./env');

/**
 * Connect to MongoDB using Mongoose.
 * Logs only the host name so connection credentials are never exposed in logs.
 */
async function connectDB(uri = env.MONGO_URI) {
  const conn = await mongoose.connect(uri);
  if (env.NODE_ENV !== 'test') {
    console.log(`MongoDB connected: ${conn.connection.host}`);
  }
  return conn;
}

/**
 * Gracefully close the active Mongoose connection.
 */
async function disconnectDB() {
  await mongoose.connection.close();
}

module.exports = { connectDB, disconnectDB };
