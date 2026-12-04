import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = express.Router();

// Configure Multer disk storage for product images
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { files: 7, fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
});

// Helper to safely delete local files from /uploads
const deleteLocalImages = (urls = []) => {
  urls.forEach((url) => {
    const filename = url?.split('/uploads/')[1];
    if (filename) {
      const filePath = path.join('uploads', filename);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
  });
};

// Helper: Extract & normalize #hashtags from description and dedicated hashtags field
const extractHashtags = (text = '', extraTags = '') => {
  const combined = `${text} ${extraTags}`;
  const matches = combined.match(/#[a-zA-Z0-9_-]+/g) || [];
  return [...new Set(matches.map((tag) => tag.slice(1).toLowerCase()))];
};

// Helper: Clamp discount percentage strictly to integers between 0 and 99
const parseDiscount = (val) => {
  const num = Number(val);
  if (Number.isNaN(num) || num < 0) return 0;
  return Math.min(99, Math.round(num));
};

// Seller: Update WhatsApp alert number & UPI ID
router.patch('/profile', authenticate, authorizeRoles('seller'), async (req, res) => {
  try {
    const updates = {};
    if (req.body.whatsappNumber !== undefined) {
      updates.whatsappNumber = String(req.body.whatsappNumber).trim();
    }
    if (req.body.upiId !== undefined) {
      updates.upiId = String(req.body.upiId).trim();
    }

    const seller = await User.findByIdAndUpdate(req.user.id, updates, { new: true }).select(
      '-password'
    );
    if (!seller) return res.status(404).json({ message: 'Seller not found' });

    res.json(seller);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Seller: Get own products
router.get('/products', authenticate, authorizeRoles('seller'), async (req, res) => {
  try {
    const products = await Product.find({ seller: req.user.id }).sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Seller: Add new product (Min 2, Max 7 images + hashtags + discount %)
router.post(
  '/products',
  authenticate,
  authorizeRoles('seller'),
  upload.array('images', 7),
  async (req, res) => {
    try {
      if (!req.files || req.files.length < 2 || req.files.length > 7) {
        return res
          .status(400)
          .json({ message: 'Please upload a minimum of 2 and maximum of 7 product images.' });
      }

      const imageUrls = req.files.map((file) => `http://localhost:5000/uploads/${file.filename}`);
      const sizes = req.body.sizes ? JSON.parse(req.body.sizes) : [];

      const product = await Product.create({
        title: req.body.title,
        description: req.body.description,
        hashtags: extractHashtags(req.body.description, req.body.hashtags),
        price: Number(req.body.price),
        discountPercentage: parseDiscount(req.body.discountPercentage),
        stock: Number(req.body.stock),
        category: req.body.category,
        sizes,
        images: imageUrls,
        imageUrl: imageUrls[0],
        seller: req.user.id,
      });

      res.status(201).json(product);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// Seller: Quick Inline Stock Adjustment (+/-)
router.patch('/products/:id/stock', authenticate, authorizeRoles('seller'), async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, seller: req.user.id });
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const updatedStock = Math.max(0, Number(req.body.stock));
    product.stock = updatedStock;
    await product.save();
    res.json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Seller: Edit existing product
router.put(
  '/products/:id',
  authenticate,
  authorizeRoles('seller'),
  upload.array('images', 7),
  async (req, res) => {
    try {
      const product = await Product.findOne({ _id: req.params.id, seller: req.user.id });
      if (!product) return res.status(404).json({ message: 'Product not found' });

      const retainedImages = req.body.existingImages ? JSON.parse(req.body.existingImages) : [];
      const newImageUrls = (req.files || []).map(
        (file) => `http://localhost:5000/uploads/${file.filename}`
      );
      const finalImages = [...retainedImages, ...newImageUrls];

      if (finalImages.length < 2 || finalImages.length > 7) {
        deleteLocalImages(newImageUrls);
        return res
          .status(400)
          .json({ message: 'Product must have between 2 and 7 images total.' });
      }

      const removedImages = (product.images || []).filter((img) => !retainedImages.includes(img));
      deleteLocalImages(removedImages);

      product.title = req.body.title ?? product.title;
      product.description = req.body.description ?? product.description;
      product.hashtags = extractHashtags(
        req.body.description ?? product.description,
        req.body.hashtags ?? ''
      );
      product.price = req.body.price !== undefined ? Number(req.body.price) : product.price;
      if (req.body.discountPercentage !== undefined) {
        product.discountPercentage = parseDiscount(req.body.discountPercentage);
      }
      product.stock = req.body.stock !== undefined ? Number(req.body.stock) : product.stock;
      product.category = req.body.category ?? product.category;
      product.sizes = req.body.sizes ? JSON.parse(req.body.sizes) : product.sizes;
      product.images = finalImages;
      product.imageUrl = finalImages[0];

      await product.save();
      res.json(product);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// Seller: Delete product
router.delete('/products/:id', authenticate, authorizeRoles('seller'), async (req, res) => {
  try {
    const product = await Product.findOneAndDelete({ _id: req.params.id, seller: req.user.id });
    if (!product) return res.status(404).json({ message: 'Product not found' });

    deleteLocalImages(product.images?.length ? product.images : [product.imageUrl]);
    res.json({ message: 'Product deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Seller: View orders containing their items (includes shippingAddress & guestInfo)
router.get('/orders', authenticate, authorizeRoles('seller'), async (req, res) => {
  try {
    const orders = await Order.find({ 'items.seller': req.user.id })
      .populate('customer', 'name email')
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Seller: Update item status
router.patch('/orders/:orderId/items/:itemId', authenticate, authorizeRoles('seller'), async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const item = order.items.id(req.params.itemId);
    if (!item || item.seller.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to update this item' });
    }

    item.status = req.body.status;
    await order.save();
    res.json(order);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;