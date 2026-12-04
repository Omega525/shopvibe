import express from 'express';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = express.Router();

// Admin: Get all users & sellers
router.get('/users', authenticate, authorizeRoles('admin'), async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Admin: Approve or toggle seller status
router.patch('/sellers/:id/approve', authenticate, authorizeRoles('admin'), async (req, res) => {
  try {
    const seller = await User.findByIdAndUpdate(
      req.params.id,
      { isApproved: req.body.isApproved },
      { new: true }
    ).select('-password');
    res.json(seller);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Admin: Update seller commission percentage (0 - 100)
router.patch('/sellers/:id/commission', authenticate, authorizeRoles('admin'), async (req, res) => {
  try {
    const rate = Number(req.body.commissionRate);
    if (Number.isNaN(rate) || rate < 0 || rate > 100) {
      return res.status(400).json({ message: 'Commission rate must be between 0 and 100' });
    }

    const seller = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'seller' },
      { commissionRate: rate },
      { new: true }
    ).select('-password');

    if (!seller) {
      return res.status(404).json({ message: 'Seller not found' });
    }

    res.json(seller);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Admin: Platform overview metrics (including vendor commission)
router.get('/stats', authenticate, authorizeRoles('admin'), async (req, res) => {
  try {
    const [totalUsers, totalSellers, totalProducts, sellers, orders] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'seller' }),
      Product.countDocuments(),
      User.find({ role: 'seller' }).select('commissionRate'),
      Order.find(),
    ]);

    const rateBySellerId = new Map(
      sellers.map((s) => [s._id.toString(), Number(s.commissionRate ?? 8)])
    );

    let totalRevenue = 0;
    let totalCommission = 0;

    for (const order of orders) {
      totalRevenue += Number(order.totalAmount || 0);
      for (const item of order.items || []) {
        if (item.status === 'cancelled') continue;
        const itemTotal = Number(item.price || 0) * Number(item.quantity || 1);
        const rate = rateBySellerId.get(item.seller?.toString()) ?? 8;
        totalCommission += Math.round(itemTotal * (rate / 100));
      }
    }

    const totalSellerPayout = Math.max(0, totalRevenue - totalCommission);

    res.json({
      totalUsers,
      totalSellers,
      totalProducts,
      totalOrders: orders.length,
      totalRevenue,
      totalCommission,
      totalSellerPayout,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;