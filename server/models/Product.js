import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    hashtags: [{ type: String }],
    price: { type: Number, required: true, min: 0 },
    discountPercentage: { type: Number, default: 0, min: 0, max: 99 },
    stock: { type: Number, required: true, min: 0 },
    category: { type: String, required: true },
    sizes: [{ type: String }],
    images: {
      type: [String],
      validate: {
        validator: (arr) => arr.length >= 2 && arr.length <= 7,
        message: 'A product must have between 2 and 7 images.',
      },
      required: true,
    },
    imageUrl: { type: String },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('Product', productSchema);