import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import User from './models/User.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error('Missing MONGO_URI in .env');
  process.exit(1);
}

async function seedAdmin() {
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    console.log('Connected to MongoDB Atlas');

    const email = 'chetan@shopvibe.com';
    await User.deleteOne({ email });

    const hashedPassword = await bcrypt.hash('Ch3t@n525', 10);

    const admin = new User({
      name: 'Chetan Admin',
      email,
      password: hashedPassword,
      role: 'admin',
      isApproved: true,
    });

    await admin.save();
    console.log('Admin re-seeded with hashed password:', {
      id: admin._id,
      email: admin.email,
      role: admin.role,
    });
  } catch (err) {
    console.error('Seed error:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin();