import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error('Missing MONGO_URI in .env');
  process.exit(1);
}

async function removeAdmin() {
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    console.log('Connected to MongoDB Atlas');

    const adminEmail = 'admin@shopvibe.local';
    const result = await User.deleteOne({ email: adminEmail, role: 'admin' });

    console.log('Deleted count:', result.deletedCount);
  } catch (err) {
    console.error('Remove admin error:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

removeAdmin();
