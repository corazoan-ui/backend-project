const mongoose = require('mongoose');

let mongodInstance = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  try {
    let mongoUri = process.env.MONGODB_URI;

    // Support automatic in-memory mongodb fallback if configured or local mongo is absent
    if (process.env.USE_MEMORY_DB === 'true' || !mongoUri) {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongodInstance = await MongoMemoryServer.create();
      mongoUri = mongodInstance.getUri();
      console.log(`[Database] Using MongoMemoryServer at: ${mongoUri}`);
    }

    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[Database] MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (err) {
    console.error(`[Database Error] ${err.message}`);
    // If standard URI failed and we didn't try memory db yet, fall back gracefully
    if (process.env.USE_MEMORY_DB !== 'true') {
      console.log('[Database] Falling back to MongoMemoryServer...');
      try {
        const { MongoMemoryServer } = require('mongodb-memory-server');
        mongodInstance = await MongoMemoryServer.create();
        const fallbackUri = mongodInstance.getUri();
        const conn = await mongoose.connect(fallbackUri);
        console.log(`[Database] Connected via fallback MongoMemoryServer: ${fallbackUri}`);
        return conn;
      } catch (innerErr) {
        console.error('[Database Fatal] Fallback failed:', innerErr.message);
        process.exit(1);
      }
    } else {
      process.exit(1);
    }
  }
};

const disconnectDB = async () => {
  try {
    await mongoose.disconnect();
    if (mongodInstance) {
      await mongodInstance.stop();
    }
  } catch (err) {
    console.error('[Database Error during disconnect]', err);
  }
};

module.exports = { connectDB, disconnectDB };
