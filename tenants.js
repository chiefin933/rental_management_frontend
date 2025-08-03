const express = require('express');
const { body, validationResult } = require('express-validator');
const Tenant = require('../models/Tenant');
const Property = require('../models/Property');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/tenants
// @desc    Get all tenants
// @access  Private (Manager and Accountant)
router.get('/api/tenants', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const { page = 1, limit = 10, status, search, property } = req.query;
    
    // Build query
    const query = { isActive: true };
    
    if (status && ['active', 'pending', 'expired', 'terminated'].includes(status)) {
      query.status = status;
    }
    
    if (property) {
      query['lease.property'] = property;
    }
    
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { 'lease.unit': { $regex: search, $options: 'i' } }
      ];
    }

    const tenants = await Tenant.find(query)
      .populate('lease.property', 'name address')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Tenant.countDocuments(query);

    res.json({
      success: true,
      data: {
        tenants,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Get tenants error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/tenants/:id
// @desc    Get tenant by ID
// @access  Private (Manager and Accountant)
router.get('/api/tenants/:id', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const tenant = await Tenant.findById(req.params.id)
      .populate('lease.property', 'name address contact')
      .populate('notes.addedBy', 'firstName lastName username');
    
    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
      });
    }

    res.json({
      success: true,
      data: {
        tenant
      }
    });

  } catch (error) {
    console.error('Get tenant error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   POST /api/tenants
// @desc    Create new tenant
// @access  Private (Manager only)
router.post('/api/tenants', auth, authorize('manager'), [
  body('firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('phone')
    .isMobilePhone()
    .withMessage('Please provide a valid phone number'),
  body('dateOfBirth')
    .isISO8601()
    .withMessage('Please provide a valid date of birth'),
  body('lease.property')
    .isMongoId()
    .withMessage('Please provide a valid property ID'),
  body('lease.unit')
    .trim()
    .notEmpty()
    .withMessage('Unit is required'),
  body('lease.startDate')
    .isISO8601()
    .withMessage('Please provide a valid lease start date'),
  body('lease.endDate')
    .isISO8601()
    .withMessage('Please provide a valid lease end date'),
  body('lease.monthlyRent')
    .isNumeric()
    .isFloat({ min: 0 })
    .withMessage('Monthly rent must be a positive number'),
  body('lease.securityDeposit')
    .isNumeric()
    .isFloat({ min: 0 })
    .withMessage('Security deposit must be a positive number')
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

    // Check if email already exists
    const existingTenant = await Tenant.findOne({ email: req.body.email });
    if (existingTenant) {
      return res.status(400).json({
        success: false,
        message: 'Email already exists'
      });
    }

    // Verify property exists
    const property = await Property.findById(req.body.lease.property);
    if (!property) {
      return res.status(400).json({
        success: false,
        message: 'Property not found'
      });
    }

    // Check if unit exists in property
    const unit = property.units.find(u => u.unitNumber === req.body.lease.unit);
    if (!unit) {
      return res.status(400).json({
        success: false,
        message: 'Unit not found in property'
      });
    }

    // Check if unit is available
    if (unit.status !== 'available') {
      return res.status(400).json({
        success: false,
        message: 'Unit is not available'
      });
    }

    // Create tenant
    const tenant = new Tenant(req.body);
    await tenant.save();

    // Update unit status to occupied
    unit.status = 'occupied';
    await property.save();

    // Populate property info for response
    await tenant.populate('lease.property', 'name address');

    res.status(201).json({
      success: true,
      message: 'Tenant created successfully',
      data: {
        tenant
      }
    });

  } catch (error) {
    console.error('Create tenant error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during tenant creation'
    });
  }
});

// @route   PUT /api/tenants/:id
// @desc    Update tenant
// @access  Private (Manager only)
router.put('/:id', auth, authorize('manager'), [
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('phone')
    .optional()
    .isMobilePhone()
    .withMessage('Please provide a valid phone number'),
  body('status')
    .optional()
    .isIn(['active', 'pending', 'expired', 'terminated'])
    .withMessage('Status must be active, pending, expired, or terminated')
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

    // Check if email is being updated and if it already exists
    if (req.body.email) {
      const existingTenant = await Tenant.findOne({ 
        email: req.body.email, 
        _id: { $ne: req.params.id } 
      });
      
      if (existingTenant) {
        return res.status(400).json({
          success: false,
          message: 'Email already exists'
        });
      }
    }

    const tenant = await Tenant.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('lease.property', 'name address');

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
      });
    }

    res.json({
      success: true,
      message: 'Tenant updated successfully',
      data: {
        tenant
      }
    });

  } catch (error) {
    console.error('Update tenant error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during tenant update'
    });
  }
});

// @route   DELETE /api/tenants/:id
// @desc    Delete tenant (soft delete)
// @access  Private (Manager only)
router.delete('/:id', auth, authorize('manager'), async (req, res) => {
  try {
    const tenant = await Tenant.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
      });
    }

    // Update unit status to available
    const property = await Property.findById(tenant.lease.property);
    if (property) {
      const unit = property.units.find(u => u.unitNumber === tenant.lease.unit);
      if (unit) {
        unit.status = 'available';
        await property.save();
      }
    }

    res.json({
      success: true,
      message: 'Tenant deleted successfully'
    });

  } catch (error) {
    console.error('Delete tenant error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during tenant deletion'
    });
  }
});

// @route   POST /api/tenants/:id/notes
// @desc    Add note to tenant
// @access  Private (Manager and Accountant)
router.post('/:id/notes', auth, authorize('manager', 'accountant'), [
  body('content')
    .trim()
    .notEmpty()
    .withMessage('Note content is required'),
  body('category')
    .optional()
    .isIn(['general', 'payment', 'maintenance', 'complaint', 'violation'])
    .withMessage('Invalid note category')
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

    const tenant = await Tenant.findById(req.params.id);
    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
      });
    }

    tenant.notes.push({
      content: req.body.content,
      category: req.body.category || 'general',
      addedBy: req.user.id,
      addedAt: new Date()
    });

    await tenant.save();
    await tenant.populate('notes.addedBy', 'firstName lastName username');

    res.json({
      success: true,
      message: 'Note added successfully',
      data: {
        note: tenant.notes[tenant.notes.length - 1]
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

// @route   GET /api/tenants/stats/overview
// @desc    Get tenant statistics overview
// @access  Private (Manager and Accountant)
router.get('/stats/overview', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const totalTenants = await Tenant.countDocuments({ isActive: true });
    const activeTenants = await Tenant.countDocuments({ status: 'active', isActive: true });
    const pendingTenants = await Tenant.countDocuments({ status: 'pending', isActive: true });
    const expiredTenants = await Tenant.countDocuments({ status: 'expired', isActive: true });
    
    // Expiring leases (next 30 days)
    const expiringLeases = await Tenant.getExpiringLeases(30);
    
    // Recent tenants (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentTenants = await Tenant.countDocuments({
      createdAt: { $gte: thirtyDaysAgo },
      isActive: true
    });

    res.json({
      success: true,
      data: {
        totalTenants,
        activeTenants,
        pendingTenants,
        expiredTenants,
        expiringLeases: expiringLeases.length,
        recentTenants,
        occupancyRate: totalTenants > 0 ? Math.round((activeTenants / totalTenants) * 100) : 0
      }
    });

  } catch (error) {
    console.error('Tenant stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/tenants/expiring-leases
// @desc    Get tenants with expiring leases
// @access  Private (Manager and Accountant)
router.get('/expiring-leases', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const expiringLeases = await Tenant.getExpiringLeases(parseInt(days));

    res.json({
      success: true,
      data: {
        tenants: expiringLeases
      }
    });

  } catch (error) {
    console.error('Expiring leases error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

module.exports = router;
