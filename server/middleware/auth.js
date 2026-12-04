import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'shopvibe_super_secret_key_2026';

export const authenticate = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token provided' });

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
};

export const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied for your portal role' });
    }
    if (req.user.role === 'seller' && !req.user.isApproved) {
      return res.status(403).json({ message: 'Seller account is pending Admin approval' });
    }
    next();
  };
};