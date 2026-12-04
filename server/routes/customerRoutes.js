import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { notifySellersOfOrder } from '../utils/notifySeller.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'shopvibe_super_secret_key_2026';

// Public: Browse all products
router.get('/products', async (req, res) => {
  try {
    const products = await Product.find().populate('seller', 'storeName name');
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Public / Authenticated: Place an order (Guest or Logged-in Customer)
router.post('/orders', async (req, res) => {
  try {
    const { items, shippingAddress, guestInfo, sellerNotificationOverrides } = req.body;

    // Check if an auth token was sent
    let customerId = null;
    let decodedUser = null;
    const token = req.headers.authorization?.split(' ')[1];
    if (token) {
      try {
        decodedUser = jwt.verify(token, JWT_SECRET);
        customerId = decodedUser.id;
      } catch {
        // Proceed as guest if token is invalid/expired
      }
    }

    if (!customerId && (!guestInfo?.name || !guestInfo?.email)) {
      return res.status(400).json({ message: 'Name and email are required for guest checkout' });
    }

    let totalAmount = 0;
    const orderItems = [];

    for (const item of items || []) {
      const product = await Product.findById(item.productId);
      if (!product || product.stock < item.quantity) {
        return res
          .status(400)
          .json({ message: `Insufficient stock for ${product?.title || 'item'}` });
      }
      product.stock -= item.quantity;
      await product.save();

      totalAmount += product.price * item.quantity;
      orderItems.push({
        product: product._id,
        seller: product.seller,
        title: product.title,
        quantity: item.quantity,
        price: product.price,
      });
    }

    const order = await Order.create({
      customer: customerId,
      guestInfo: customerId ? undefined : guestInfo,
      items: orderItems,
      totalAmount,
      shippingAddress,
    });

    // Notify involved sellers via Email and WhatsApp
    const sellerIds = [...new Set(order.items.map((i) => i.seller.toString()))];
    const sellerDocs = await User.find({ _id: { $in: sellerIds } }).select(
      'name storeName email phone whatsappNumber'
    );

    const sellersById = new Map(
      sellerDocs.map((s) => {
        const docObj = s.toObject();
        if (sellerNotificationOverrides?.whatsappNumber && !docObj.whatsappNumber) {
          docObj.whatsappNumber = sellerNotificationOverrides.whatsappNumber;
        }
        if (sellerNotificationOverrides?.email && !docObj.email) {
          docObj.email = sellerNotificationOverrides.email;
        }
        return [s._id.toString(), docObj];
      })
    );

    let buyerName = guestInfo?.name || 'Customer';
    if (customerId) {
      const buyerDoc = await User.findById(customerId).select('name');
      buyerName = buyerDoc?.name || decodedUser?.name || buyerName;
    }

    notifySellersOfOrder({
      order,
      sellersById,
      buyerName,
    }).catch((err) => console.error('Seller notification error:', err));

    res.status(201).json(order);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Post-Checkout: Create customer account & link previous guest orders
router.post('/claim-account', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return res
        .status(400)
        .json({ message: 'An account with this email already exists. Please log in.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: 'customer',
      isApproved: true,
    });

    // Link all guest orders matching this email to the new user account
    await Order.updateMany(
      { 'guestInfo.email': email, customer: null },
      { $set: { customer: user._id } }
    );

    const token = jwt.sign(
      { id: user._id, role: user.role, isApproved: user.isApproved },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isApproved: true,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Customer: View own orders
router.get('/orders', authenticate, authorizeRoles('customer'), async (req, res) => {
  try {
    const orders = await Order.find({ customer: req.user.id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;