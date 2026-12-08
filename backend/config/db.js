const mongoose = require('mongoose');

async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGO_URI environment variable is missing');
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  console.log(`[DB] Connected to MongoDB: ${mongoose.connection.name}`);
}

module.exports = connectDB;
