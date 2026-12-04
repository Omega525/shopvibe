import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ['customer', 'seller', 'admin'],
      default: 'customer',
    },
    storeName: { type: String },
    isApproved: { type: Boolean, default: true },
    commissionRate: { type: Number, default: 8, min: 0, max: 100 },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);