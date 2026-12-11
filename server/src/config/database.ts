import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let memoryServer: MongoMemoryServer | null = null;

export const connectDatabase = async (): Promise<void> => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nexpad_arena';

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 1500,
    });
    console.log('✅ Connected to MongoDB:', mongoUri);
  } catch (err) {
    console.log('⚠️ Local MongoDB not running. Starting zero-config In-Memory MongoDB...');
    memoryServer = await MongoMemoryServer.create();
    const uri = memoryServer.getUri();
    await mongoose.connect(uri);
    console.log('✅ Connected to In-Memory MongoDB (100% Ready for Development)');
  }
};
