const express = require('express');
const { body, validationResult } = require('express-validator');
const Payment = require('../models/Payment');
const Tenant = require('../models/Tenant');
const Property = require('../models/Property');
const { auth, authorize, accountantOnly } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/payments
// @desc    Get all payments
// @access  Private (Manager and Accountant)
router.get('/', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      status, 
      type, 
      tenant, 
      property, 
      startDate, 
      endDate 
    } = req.query;
    
    // Build query
    const query = { isActive: true };
    
    if (status && ['pending', 'paid', 'overdue', 'partial', 'cancelled', 'refunded'].includes(status)) {
      query.status = status;
    }
    
    if (type && ['rent', 'deposit', 'late-fee', 'pet-fee', 'parking-fee', 'utility', 'maintenance', 'other'].includes(type)) {
      query.type = type;
    }
    
    if (tenant) {
      query.tenant = tenant;
    }
    
    if (property) {
      query.property = property;
    }
    
    if (startDate || endDate) {
      query.dueDate = {};
      if (startDate) query.dueDate.$gte = new Date(startDate);
      if (endDate) query.dueDate.$lte = new Date(endDate);
    }

    const payments = await Payment.find(query)
      .populate('tenant', 'firstName lastName email')
      .populate('property', 'name address')
      .populate('processedBy', 'firstName lastName username')
      .sort({ dueDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Payment.countDocuments(query);

    res.json({
      success: true,
      data: {
        payments,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Get payments error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/payments/:id
// @desc    Get payment by ID
// @access  Private (Manager and Accountant)
router.get('/:id', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate('tenant', 'firstName lastName email phone')
      .populate('property', 'name address contact')
      .populate('processedBy', 'firstName lastName username')
      .populate('notes.addedBy', 'firstName lastName username');
    
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    res.json({
      success: true,
      data: {
        payment
      }
    });

  } catch (error) {
    console.error('Get payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   POST /api/payments
// @desc    Create new payment
// @access  Private (Manager and Accountant)
router.post('/', auth, authorize('manager', 'accountant'), [
  body('tenant')
    .isMongoId()
    .withMessage('Please provide a valid tenant ID'),
  body('property')
    .isMongoId()
    .withMessage('Please provide a valid property ID'),
  body('unit')
    .trim()
    .notEmpty()
    .withMessage('Unit is required'),
  body('type')
    .isIn(['rent', 'deposit', 'late-fee', 'pet-fee', 'parking-fee', 'utility', 'maintenance', 'other'])
    .withMessage('Invalid payment type'),
  body('amount')
    .isNumeric()
    .isFloat({ min: 0 })
    .withMessage('Amount must be a positive number'),
  body('dueDate')
    .isISO8601()
    .withMessage('Please provide a valid due date')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    // Verify tenant exists
    const tenant = await Tenant.findById(req.body.tenant);
    if (!tenant) {
      return res.status(400).json({
        success: false,
        message: 'Tenant not found'
      });
    }

    // Verify property exists
    const property = await Property.findById(req.body.property);
    if (!property) {
      return res.status(400).json({
        success: false,
        message: 'Property not found'
      });
    }

    const payment = new Payment(req.body);
    await payment.save();

    // Populate for response
    await payment.populate('tenant', 'firstName lastName email');
    await payment.populate('property', 'name address');

    res.status(201).json({
      success: true,
      message: 'Payment created successfully',
      data: {
        payment
      }
    });

  } catch (error) {
    console.error('Create payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during payment creation'
    });
  }
});

// @route   PUT /api/payments/:id
// @desc    Update payment
// @access  Private (Manager and Accountant)
router.put('/:id', auth, authorize('manager', 'accountant'), [
  body('amount')
    .optional()
    .isNumeric()
    .isFloat({ min: 0 })
    .withMessage('Amount must be a positive number'),
  body('dueDate')
    .optional()
    .isISO8601()
    .withMessage('Please provide a valid due date'),
  body('status')
    .optional()
    .isIn(['pending', 'paid', 'overdue', 'partial', 'cancelled', 'refunded'])
    .withMessage('Invalid payment status')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const payment = await Payment.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    )
    .populate('tenant', 'firstName lastName email')
    .populate('property', 'name address');

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    res.json({
      success: true,
      message: 'Payment updated successfully',
      data: {
        payment
      }
    });

  } catch (error) {
    console.error('Update payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during payment update'
    });
  }
});

// @route   POST /api/payments/:id/process
// @desc    Process payment (mark as paid)
// @access  Private (Accountant only)
router.post('/:id/process', accountantOnly, [
  body('paymentMethod')
    .isIn(['bank-transfer', 'credit-card', 'debit-card', 'cash', 'check', 'online', 'mobile-app'])
    .withMessage('Invalid payment method'),
  body('transactionId')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Transaction ID cannot be empty'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    if (payment.status === 'paid') {
      return res.status(400).json({
        success: false,
        message: 'Payment is already processed'
      });
    }

    // Process payment
    await payment.markAsPaid(
      req.body.paymentMethod,
      req.body.transactionId,
      req.user.id
    );

    // Add note if provided
    if (req.body.notes) {
      await payment.addNote(req.body.notes, req.user.id);
    }

    // Populate for response
    await payment.populate('tenant', 'firstName lastName email');
    await payment.populate('property', 'name address');
    await payment.populate('processedBy', 'firstName lastName username');

    res.json({
      success: true,
      message: 'Payment processed successfully',
      data: {
        payment
      }
    });

  } catch (error) {
    console.error('Process payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during payment processing'
    });
  }
});

// @route   POST /api/payments/:id/refund
// @desc    Process refund
// @access  Private (Accountant only)
router.post('/:id/refund', accountantOnly, [
  body('amount')
    .isNumeric()
    .isFloat({ min: 0 })
    .withMessage('Refund amount must be a positive number'),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('Refund reason is required')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    if (payment.status !== 'paid') {
      return res.status(400).json({
        success: false,
        message: 'Can only refund paid payments'
      });
    }

    if (req.body.amount > payment.amount) {
      return res.status(400).json({
        success: false,
        message: 'Refund amount cannot exceed payment amount'
      });
    }

    // Process refund
    await payment.processRefund(
      req.body.amount,
      req.body.reason,
      req.user.id
    );

    // Populate for response
    await payment.populate('tenant', 'firstName lastName email');
    await payment.populate('property', 'name address');

    res.json({
      success: true,
      message: 'Refund processed successfully',
      data: {
        payment
      }
    });

  } catch (error) {
    console.error('Process refund error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during refund processing'
    });
  }
});

// @route   POST /api/payments/:id/notes
// @desc    Add note to payment
// @access  Private (Manager and Accountant)
router.post('/:id/notes', auth, authorize('manager', 'accountant'), [
  body('content')
    .trim()
    .notEmpty()
    .withMessage('Note content is required')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    await payment.addNote(req.body.content, req.user.id);
    await payment.populate('notes.addedBy', 'firstName lastName username');

    res.json({
      success: true,
      message: 'Note added successfully',
      data: {
        note: payment.notes[payment.notes.length - 1]
      }
    });

  } catch (error) {
    console.error('Add note error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/payments/overdue
// @desc    Get overdue payments
// @access  Private (Manager and Accountant)
router.get('/overdue', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const overduePayments = await Payment.getOverduePayments();

    res.json({
      success: true,
      data: {
        payments: overduePayments
      }
    });

  } catch (error) {
    console.error('Overdue payments error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/payments/upcoming
// @desc    Get upcoming payments
// @access  Private (Manager and Accountant)
router.get('/upcoming', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const upcomingPayments = await Payment.getUpcomingPayments(parseInt(days));

    res.json({
      success: true,
      data: {
        payments: upcomingPayments
      }
    });

  } catch (error) {
    console.error('Upcoming payments error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/payments/stats/financial
// @desc    Get financial summary
// @access  Private (Manager and Accountant)
router.get('/stats/financial', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const financialSummary = await Payment.getFinancialSummary(startDate, endDate);

    res.json({
      success: true,
      data: financialSummary[0] || {
        totalPaid: 0,
        totalPending: 0,
        totalOverdue: 0,
        totalRefunded: 0,
        paymentCount: 0,
        paidCount: 0,
        overdueCount: 0,
        collectionRate: 0
      }
    });

  } catch (error) {
    console.error('Financial stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/payments/stats/monthly-revenue
// @desc    Get monthly revenue statistics
// @access  Private (Manager and Accountant)
router.get('/stats/monthly-revenue', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const { year = new Date().getFullYear() } = req.query;
    const monthlyRevenue = await Payment.getMonthlyRevenue(parseInt(year));

    // Fill in missing months with 0 revenue
    const completeData = [];
    for (let month = 1; month <= 12; month++) {
      const monthData = monthlyRevenue.find(item => item.month === month);
      completeData.push({
        month,
        revenue: monthData ? monthData.revenue : 0,
        count: monthData ? monthData.count : 0
      });
    }

    res.json({
      success: true,
      data: {
        year: parseInt(year),
        monthlyRevenue: completeData
      }
    });

  } catch (error) {
    console.error('Monthly revenue error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/payments/tenant/:tenantId
// @desc    Get payments by tenant
// @access  Private (Manager and Accountant)
router.get('/tenant/:tenantId', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const payments = await Payment.getPaymentsByTenant(req.params.tenantId, startDate, endDate);

    res.json({
      success: true,
      data: {
        payments
      }
    });

  } catch (error) {
    console.error('Tenant payments error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/payments/property/:propertyId
// @desc    Get payments by property
// @access  Private (Manager and Accountant)
router.get('/property/:propertyId', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const payments = await Payment.getPaymentsByProperty(req.params.propertyId, startDate, endDate);

    res.json({
      success: true,
      data: {
        payments
      }
    });

  } catch (error) {
    console.error('Property payments error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

module.exports = router;
