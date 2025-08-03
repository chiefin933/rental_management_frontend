const express = require('express');
const { body, validationResult } = require('express-validator');
const Property = require('../models/Property');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/properties
// @desc    Get all properties
// @access  Private (Manager and Accountant)
router.get('/', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const { page = 1, limit = 10, type, city, state, search } = req.query;
    
    // Build query
    const query = { isActive: true };
    
    if (type && ['apartment', 'house', 'condo', 'townhouse', 'studio', 'duplex', 'commercial'].includes(type)) {
      query.type = type;
    }
    
    if (city) {
      query['address.city'] = { $regex: city, $options: 'i' };
    }
    
    if (state) {
      query['address.state'] = { $regex: state, $options: 'i' };
    }
    
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { 'address.street': { $regex: search, $options: 'i' } },
        { 'address.city': { $regex: search, $options: 'i' } }
      ];
    }

    const properties = await Property.find(query)
      .populate('manager', 'firstName lastName username')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Property.countDocuments(query);

    res.json({
      success: true,
      data: {
        properties,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Get properties error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/properties/:id
// @desc    Get property by ID
// @access  Private (Manager and Accountant)
router.get('/:id', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const property = await Property.findById(req.params.id)
      .populate('manager', 'firstName lastName username email phone');
    
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Property not found'
      });
    }

    res.json({
      success: true,
      data: {
        property
      }
    });

  } catch (error) {
    console.error('Get property error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   POST /api/properties
// @desc    Create new property
// @access  Private (Manager only)
router.post('/', auth, authorize('manager'), [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Property name must be between 2 and 100 characters'),
  body('type')
    .isIn(['apartment', 'house', 'condo', 'townhouse', 'studio', 'duplex', 'commercial'])
    .withMessage('Invalid property type'),
  body('address.street')
    .trim()
    .notEmpty()
    .withMessage('Street address is required'),
  body('address.city')
    .trim()
    .notEmpty()
    .withMessage('City is required'),
  body('address.state')
    .trim()
    .notEmpty()
    .withMessage('State is required'),
  body('address.zipCode')
    .trim()
    .notEmpty()
    .withMessage('ZIP code is required'),
  body('contact.phone')
    .isMobilePhone()
    .withMessage('Please provide a valid contact phone number'),
  body('contact.email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid contact email')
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

    // Set manager to current user
    const propertyData = {
      ...req.body,
      manager: req.user.id
    };

    const property = new Property(propertyData);
    await property.save();

    // Populate manager info for response
    await property.populate('manager', 'firstName lastName username');

    res.status(201).json({
      success: true,
      message: 'Property created successfully',
      data: {
        property
      }
    });

  } catch (error) {
    console.error('Create property error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during property creation'
    });
  }
});

// @route   PUT /api/properties/:id
// @desc    Update property
// @access  Private (Manager only)
router.put('/:id', auth, authorize('manager'), [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Property name must be between 2 and 100 characters'),
  body('type')
    .optional()
    .isIn(['apartment', 'house', 'condo', 'townhouse', 'studio', 'duplex', 'commercial'])
    .withMessage('Invalid property type'),
  body('contact.phone')
    .optional()
    .isMobilePhone()
    .withMessage('Please provide a valid contact phone number'),
  body('contact.email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid contact email')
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

    const property = await Property.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('manager', 'firstName lastName username');

    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Property not found'
      });
    }

    res.json({
      success: true,
      message: 'Property updated successfully',
      data: {
        property
      }
    });

  } catch (error) {
    console.error('Update property error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during property update'
    });
  }
});

// @route   DELETE /api/properties/:id
// @desc    Delete property (soft delete)
// @access  Private (Manager only)
router.delete('/:id', auth, authorize('manager'), async (req, res) => {
  try {
    const property = await Property.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Property not found'
      });
    }

    res.json({
      success: true,
      message: 'Property deleted successfully'
    });

  } catch (error) {
    console.error('Delete property error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during property deletion'
    });
  }
});

// @route   POST /api/properties/:id/units
// @desc    Add unit to property
// @access  Private (Manager only)
router.post('/:id/units', auth, authorize('manager'), [
  body('unitNumber')
    .trim()
    .notEmpty()
    .withMessage('Unit number is required'),
  body('bedrooms')
    .isNumeric()
    .isInt({ min: 0 })
    .withMessage('Bedrooms must be a non-negative integer'),
  body('bathrooms')
    .isNumeric()
    .isFloat({ min: 0 })
    .withMessage('Bathrooms must be a non-negative number'),
  body('rent')
    .isNumeric()
    .isFloat({ min: 0 })
    .withMessage('Rent must be a positive number'),
  body('deposit')
    .isNumeric()
    .isFloat({ min: 0 })
    .withMessage('Deposit must be a positive number')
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

    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Property not found'
      });
    }

    // Check if unit number already exists
    const existingUnit = property.units.find(unit => unit.unitNumber === req.body.unitNumber);
    if (existingUnit) {
      return res.status(400).json({
        success: false,
        message: 'Unit number already exists in this property'
      });
    }

    property.units.push(req.body);
    await property.save();

    res.json({
      success: true,
      message: 'Unit added successfully',
      data: {
        unit: property.units[property.units.length - 1]
      }
    });

  } catch (error) {
    console.error('Add unit error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   PUT /api/properties/:id/units/:unitId
// @desc    Update unit in property
// @access  Private (Manager only)
router.put('/:id/units/:unitId', auth, authorize('manager'), [
  body('bedrooms')
    .optional()
    .isNumeric()
    .isInt({ min: 0 })
    .withMessage('Bedrooms must be a non-negative integer'),
  body('bathrooms')
    .optional()
    .isNumeric()
    .isFloat({ min: 0 })
    .withMessage('Bathrooms must be a non-negative number'),
  body('rent')
    .optional()
    .isNumeric()
    .isFloat({ min: 0 })
    .withMessage('Rent must be a positive number'),
  body('deposit')
    .optional()
    .isNumeric()
    .isFloat({ min: 0 })
    .withMessage('Deposit must be a positive number'),
  body('status')
    .optional()
    .isIn(['available', 'occupied', 'maintenance', 'reserved'])
    .withMessage('Invalid unit status')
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

    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Property not found'
      });
    }

    const unit = property.units.id(req.params.unitId);
    if (!unit) {
      return res.status(404).json({
        success: false,
        message: 'Unit not found'
      });
    }

    // Update unit fields
    Object.keys(req.body).forEach(key => {
      if (req.body[key] !== undefined) {
        unit[key] = req.body[key];
      }
    });

    await property.save();

    res.json({
      success: true,
      message: 'Unit updated successfully',
      data: {
        unit
      }
    });

  } catch (error) {
    console.error('Update unit error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   DELETE /api/properties/:id/units/:unitId
// @desc    Remove unit from property
// @access  Private (Manager only)
router.delete('/:id/units/:unitId', auth, authorize('manager'), async (req, res) => {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Property not found'
      });
    }

    const unit = property.units.id(req.params.unitId);
    if (!unit) {
      return res.status(404).json({
        success: false,
        message: 'Unit not found'
      });
    }

    // Check if unit is occupied
    if (unit.status === 'occupied') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete occupied unit'
      });
    }

    property.units.pull(req.params.unitId);
    await property.save();

    res.json({
      success: true,
      message: 'Unit removed successfully'
    });

  } catch (error) {
    console.error('Delete unit error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/properties/stats/overview
// @desc    Get property statistics overview
// @access  Private (Manager and Accountant)
router.get('/stats/overview', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const totalProperties = await Property.countDocuments({ isActive: true });
    const occupancyStats = await Property.getOccupancyStats();
    const availableUnits = await Property.getAvailableUnits();

    // Property types distribution
    const propertyTypes = await Property.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        totalProperties,
        occupancyStats: occupancyStats[0] || {
          totalProperties: 0,
          totalUnits: 0,
          occupiedUnits: 0,
          availableUnits: 0,
          occupancyRate: 0
        },
        availableUnitsCount: availableUnits.length,
        propertyTypes
      }
    });

  } catch (error) {
    console.error('Property stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @route   GET /api/properties/available-units
// @desc    Get all available units across properties
// @access  Private (Manager and Accountant)
router.get('/available-units', auth, authorize('manager', 'accountant'), async (req, res) => {
  try {
    const availableUnits = await Property.getAvailableUnits();

    res.json({
      success: true,
      data: {
        units: availableUnits
      }
    });

  } catch (error) {
    console.error('Available units error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

module.exports = router;
