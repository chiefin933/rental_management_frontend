const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const { body } = require('express-validator');
const { register, login, adminLogin, registerTenant } = require('./controllers/authControllers');
require('dotenv').config();

const app = express();

// Import routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const tenantRoutes = require('./routes/tenants');
const propertyRoutes = require('./routes/properties');
const paymentRoutes = require('./routes/payments');

// Security middleware
app.use(helmet());

// Rate limiting
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Configure CORS
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  
// Logging middleware
app.use(morgan('combined'));

// Database connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/noblekeys_rental', {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
    .then(() => {
      console.log('Connected to MongoDB');
    })
    .catch((error) => {
      console.error('MongoDB connection error:', error);
    });

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.send('Server is running!');
});

// Welcome endpoint
app.get('/', (req, res) => {
  res.send('Welcome to the NobleKeys Rental API!');
});

// Register, Admin Login, and Tenant Registration endpoints
app.post('/api/auth/register', [
  body('firstName').trim().notEmpty().withMessage('First name is required'),
  body('lastName').trim().notEmpty().withMessage('Last name is required'),
  body('email').trim().isEmail().withMessage('Valid email is required'), // Add email validation
  body('phone').trim().notEmpty().withMessage('Phone number is required'),
  body('id_number').trim().notEmpty().withMessage('ID number is required'),
  body('username').trim().notEmpty().withMessage('Username is required'),
  body('password').notEmpty().withMessage('Password is required'),
  body('role').optional().isIn(['manager', 'accountant']).withMessage('Invalid role')
], register);
app.post('/api/auth/login', [
  body('username').trim().notEmpty().withMessage('Username is required'),
  body('password').notEmpty().withMessage('Password is required'),
  body('role').optional().isIn(['manager', 'accountant']).withMessage('Invalid role')
], login);
app.post('/api/auth/admin-login', [
  body('username').trim().notEmpty().withMessage('Username is required'),
  body('password').notEmpty().withMessage('Password is required'),
  body('role').optional().isIn(['manager', 'accountant']).withMessage('Invalid role')
], adminLogin);
app.post('/api/auth/register-tenant', [
  body('firstName').trim().notEmpty().withMessage('First name is required'),
  body('lastName').trim().notEmpty().withMessage('Last name is required'),
  body('email').trim().isEmail().withMessage('Valid email is required'), // Add email validation
  body('phone').trim().notEmpty().withMessage('Phone number is required'),
  body('id_number').trim().notEmpty().withMessage('ID number is required'),
  body('username').trim().notEmpty().withMessage('Username is required'),
  body('password').notEmpty().withMessage('Password is required'),
  body('role').optional().isIn(['manager', 'accountant']).withMessage('Invalid role')
], registerTenant);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tenants', tenantRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/payments', paymentRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ success: false, message: 'Not found' });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {  
  console.log(`Server is running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
  console.log(`Welcome: http://localhost:${PORT}/`);
  console.log(`Register: http://localhost:${PORT}/api/auth/register`);
  console.log(`Login: http://localhost:${PORT}/api/auth/login`);
  console.log(`Admin Login: http://localhost:${PORT}/api/auth/admin-login`);
  console.log(`Register Tenant: http://localhost:${PORT}/api/auth/register-tenant`);
  console.log(`Users: http://localhost:${PORT}/api/users`);
  console.log(`Tenants: http://localhost:${PORT}/api/tenants`);
  console.log(`Properties: http://localhost:${PORT}/api/properties`);
  console.log(`Payments: http://localhost:${PORT}/api/payments`);
  console.log(`Database: ${process.env.MONGODB_URI || 'development'}`);
});

module.exports = {
  register,
  login,
  adminLogin,
  registerTenant,
} // Export the app for testing purposes




