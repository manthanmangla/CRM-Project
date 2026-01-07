import jwt from 'jsonwebtoken';
import { prisma } from '../server.js';

export const authenticate = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        department: true,
        isActive: true,
        isApproved: true
      }
    });

    if (!user || !user.isActive || !user.isApproved) {
      return res.status(401).json({ error: 'Access denied. User not active or approved.' });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(400).json({ error: 'Invalid token.' });
  }
};

export const authorize = (departments) => {
  return (req, res, next) => {
    if (!departments.includes(req.user.department)) {
      return res.status(403).json({ error: 'Access denied. Insufficient permissions.' });
    }
    next();
  };
};