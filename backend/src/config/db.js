import mongoose from 'mongoose';

export async function connectDatabase(uri = process.env.MONGO_URI) {
  if (!uri) {
    console.warn('[db] MONGO_URI is not set. Skipping database connection.');
    return null;
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);

  console.log('[db] Connected to MongoDB');
  return mongoose.connection;
}

