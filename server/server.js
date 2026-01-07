import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

// Initialize environment variables
dotenv.config();

const app = express();

// Initialize Prisma with better error handling
let prisma;
try {
  prisma = new PrismaClient({
    log: ['error'],
    errorFormat: 'minimal'
  });
} catch (err) {
  console.error('Prisma initialization error:', err);
  process.exit(1);
}

// Export prisma for use in routes
export { prisma };

// Middleware
const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map(s => s.trim())
  : null;

console.log('CORS allowed origins:', allowedOrigins || 'ALL');

app.use(cors({
  origin: allowedOrigins || true, // when CLIENT_URL not set, allow all origins (use cautiously)
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Import routes
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import salesRoutes from './routes/sales.js';
import opsRoutes from './routes/ops.js';
import accountsRoutes from './routes/accounts.js';
import leadsRoutes from './routes/leads.js';

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/ops', opsRoutes);
app.use('/api/accounts', accountsRoutes);
app.use('/api/leads', leadsRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Root route
app.get('/', (req, res) => {
  res.json({ message: 'CRM API Server is running', status: 'OK' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Export the app for Vercel (ES module style)
export default app;