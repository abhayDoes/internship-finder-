const mongoose = require('mongoose');
const env = require('./env');

let connectionPromise = null;

/**
 * Connect to MongoDB using Mongoose with connection-promise caching for
 * serverless environments (e.g. Vercel) as well as long-lived servers (EC2).
 * Logs only the host name so connection credentials are never exposed in logs.
 */
async function connectDB(uri = env.MONGO_URI) {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 4500,
    })
    .then((conn) => {
      if (env.NODE_ENV !== 'test') {
        console.log(`MongoDB connected: ${conn.connection.host}`);
      }
      return conn;
    })
    .catch((err) => {
      connectionPromise = null;
      throw err;
    });

  return connectionPromise;
}

/**
 * Gracefully close the active Mongoose connection.
 */
async function disconnectDB() {
  connectionPromise = null;
  await mongoose.connection.close();
}

module.exports = { connectDB, disconnectDB };
