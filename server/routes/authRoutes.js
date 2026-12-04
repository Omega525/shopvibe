import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'shopvibe_super_secret_key_2026';

// Register (Customer or Seller ONLY)
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role = 'customer', storeName } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    // Block admin self-registration
    if (!['customer', 'seller'].includes(role)) {
      return res.status(403).json({ message: 'Invalid role selection' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ message: 'Email already in use' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const isApproved = role === 'seller' ? false : true; // Sellers require admin approval
    const commissionRate = role === 'seller' ? 8 : undefined;

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role,
      storeName: role === 'seller' ? storeName?.trim() : undefined,
      isApproved,
      ...(commissionRate !== undefined ? { commissionRate } : {}),
    });

    res.status(201).json({
      message:
        role === 'seller'
          ? 'Seller registered! Awaiting admin approval.'
          : 'Registration successful!',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        storeName: user.storeName,
        isApproved: user.isApproved,
        commissionRate: user.commissionRate ?? 8,
      },
    });
  } catch (err) {
    console.error('POST /api/auth/register error:', err);
    res.status(500).json({ message: err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email?.trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !user.password) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const effectiveRate = Number(user.commissionRate ?? 8);

    const token = jwt.sign(
      {
        id: user._id,
        role: user.role,
        isApproved: user.isApproved,
        commissionRate: effectiveRate,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        storeName: user.storeName,
        isApproved: user.isApproved,
        commissionRate: effectiveRate,
      },
    });
  } catch (err) {
    console.error('POST /api/auth/login error:', err);
    res.status(500).json({ message: err.message });
  }
});

export default router;