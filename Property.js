const mongoose = require('mongoose');

const propertySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Property name is required'],
    trim: true,
    maxlength: [100, 'Property name cannot exceed 100 characters']
  },
  type: {
    type: String,
    required: [true, 'Property type is required'],
    enum: ['apartment', 'house', 'condo', 'townhouse', 'studio', 'duplex', 'commercial'],
    default: 'apartment'
  },
  address: {
    street: {
      type: String,
      required: [true, 'Street address is required'],
      trim: true
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true
    },
    zipCode: {
      type: String,
      required: [true, 'ZIP code is required'],
      trim: true
    },
    country: {
      type: String,
      default: 'USA',
      trim: true
    }
  },
  units: [{
    unitNumber: {
      type: String,
      required: [true, 'Unit number is required'],
      trim: true
    },
    bedrooms: {
      type: Number,
      required: [true, 'Number of bedrooms is required'],
      min: [0, 'Bedrooms cannot be negative']
    },
    bathrooms: {
      type: Number,
      required: [true, 'Number of bathrooms is required'],
      min: [0, 'Bathrooms cannot be negative']
    },
    squareFeet: {
      type: Number,
      min: [0, 'Square feet cannot be negative']
    },
    rent: {
      type: Number,
      required: [true, 'Rent amount is required'],
      min: [0, 'Rent cannot be negative']
    },
    deposit: {
      type: Number,
      required: [true, 'Security deposit is required'],
      min: [0, 'Deposit cannot be negative']
    },
    status: {
      type: String,
      enum: ['available', 'occupied', 'maintenance', 'reserved'],
      default: 'available'
    },
    amenities: [{
      type: String,
      trim: true
    }],
    images: [{
      url: String,
      caption: String,
      isPrimary: {
        type: Boolean,
        default: false
      }
    }],
    lastRenovated: Date,
    notes: String
  }],
  amenities: [{
    name: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      trim: true
    },
    category: {
      type: String,
      enum: ['fitness', 'recreation', 'convenience', 'security', 'parking', 'pet', 'other'],
      default: 'other'
    }
  }],
  images: [{
    url: {
      type: String,
      required: true
    },
    caption: {
      type: String,
      trim: true
    },
    isPrimary: {
      type: Boolean,
      default: false
    },
    category: {
      type: String,
      enum: ['exterior', 'interior', 'amenity', 'unit', 'other'],
      default: 'other'
    }
  }],
  manager: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Property manager is required']
  },
  contact: {
    phone: {
      type: String,
      required: [true, 'Contact phone is required'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Contact email is required'],
      lowercase: true,
      trim: true
    },
    officeHours: {
      type: String,
      default: 'Mon-Fri 9AM-5PM'
    }
  },
  financials: {
    monthlyIncome: {
      type: Number,
      default: 0
    },
    yearlyIncome: {
      type: Number,
      default: 0
    },
    expenses: {
      maintenance: {
        type: Number,
        default: 0
      },
      utilities: {
        type: Number,
        default: 0
      },
      insurance: {
        type: Number,
        default: 0
      },
      taxes: {
        type: Number,
        default: 0
      },
      management: {
        type: Number,
        default: 0
      },
      other: {
        type: Number,
        default: 0
      }
    }
  },
  policies: {
    petPolicy: {
      allowed: {
        type: Boolean,
        default: false
      },
      deposit: {
        type: Number,
        default: 0
      },
      monthlyFee: {
        type: Number,
        default: 0
      },
      restrictions: {
        type: String,
        trim: true
      }
    },
    smokingPolicy: {
      type: String,
      enum: ['no-smoking', 'smoking-allowed', 'designated-areas'],
      default: 'no-smoking'
    },
    guestPolicy: {
      type: String,
      trim: true
    },
    parkingPolicy: {
      type: String,
      trim: true
    }
  },
  maintenance: [{
    type: {
      type: String,
      enum: ['routine', 'repair', 'emergency', 'inspection', 'upgrade'],
      required: true
    },
    description: {
      type: String,
      required: true
    },
    unit: {
      type: String,
      trim: true
    },
    status: {
      type: String,
      enum: ['pending', 'in-progress', 'completed', 'cancelled'],
      default: 'pending'
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'emergency'],
      default: 'medium'
    },
    cost: {
      type: Number,
      min: [0, 'Cost cannot be negative']
    },
    scheduledDate: Date,
    completedDate: Date,
    assignedTo: {
      type: String,
      trim: true
    },
    notes: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full address
propertySchema.virtual('fullAddress').get(function() {
  return `${this.address.street}, ${this.address.city}, ${this.address.state} ${this.address.zipCode}`;
});

// Virtual for total units
propertySchema.virtual('totalUnits').get(function() {
  return this.units.length;
});

// Virtual for available units
propertySchema.virtual('availableUnits').get(function() {
  return this.units.filter(unit => unit.status === 'available').length;
});

// Virtual for occupied units
propertySchema.virtual('occupiedUnits').get(function() {
  return this.units.filter(unit => unit.status === 'occupied').length;
});

// Virtual for occupancy rate
propertySchema.virtual('occupancyRate').get(function() {
  if (this.totalUnits === 0) return 0;
  return Math.round((this.occupiedUnits / this.totalUnits) * 100);
});

// Virtual for monthly potential income
propertySchema.virtual('monthlyPotentialIncome').get(function() {
  return this.units.reduce((total, unit) => total + unit.rent, 0);
});

// Virtual for monthly actual income
propertySchema.virtual('monthlyActualIncome').get(function() {
  return this.units
    .filter(unit => unit.status === 'occupied')
    .reduce((total, unit) => total + unit.rent, 0);
});

// Indexes
propertySchema.index({ 'address.city': 1 });
propertySchema.index({ 'address.state': 1 });
propertySchema.index({ 'address.zipCode': 1 });
propertySchema.index({ type: 1 });
propertySchema.index({ manager: 1 });
propertySchema.index({ isActive: 1 });
propertySchema.index({ 'units.status': 1 });

// Compound indexes
propertySchema.index({ 'address.city': 1, 'address.state': 1 });
propertySchema.index({ type: 1, isActive: 1 });

// Pre-save middleware
propertySchema.pre('save', function(next) {
  // Ensure only one primary image
  const primaryImages = this.images.filter(img => img.isPrimary);
  if (primaryImages.length > 1) {
    // Keep only the first primary image
    this.images.forEach((img, index) => {
      if (img.isPrimary && index > 0) {
        img.isPrimary = false;
      }
    });
  }
  
  // Calculate monthly income based on occupied units
  this.financials.monthlyIncome = this.monthlyActualIncome;
  
  next();
});

// Static methods
propertySchema.statics.getByManager = function(managerId) {
  return this.find({ manager: managerId, isActive: true });
};

propertySchema.statics.getAvailableUnits = function() {
  return this.aggregate([
    { $match: { isActive: true } },
    { $unwind: '$units' },
    { $match: { 'units.status': 'available' } },
    {
      $project: {
        name: 1,
        type: 1,
        fullAddress: {
          $concat: [
            '$address.street', ', ',
            '$address.city', ', ',
            '$address.state', ' ',
            '$address.zipCode'
          ]
        },
        unit: '$units'
      }
    }
  ]);
};

propertySchema.statics.getOccupancyStats = function() {
  return this.aggregate([
    { $match: { isActive: true } },
    {
      $group: {
        _id: null,
        totalProperties: { $sum: 1 },
        totalUnits: { $sum: { $size: '$units' } },
        occupiedUnits: {
          $sum: {
            $size: {
              $filter: {
                input: '$units',
                cond: { $eq: ['$$this.status', 'occupied'] }
              }
            }
          }
        },
        availableUnits: {
          $sum: {
            $size: {
              $filter: {
                input: '$units',
                cond: { $eq: ['$$this.status', 'available'] }
              }
            }
          }
        }
      }
    },
    {
      $project: {
        _id: 0,
        totalProperties: 1,
        totalUnits: 1,
        occupiedUnits: 1,
        availableUnits: 1,
        occupancyRate: {
          $round: [
            { $multiply: [{ $divide: ['$occupiedUnits', '$totalUnits'] }, 100] },
            2
          ]
        }
      }
    }
  ]);
};

module.exports = mongoose.model('Property', propertySchema);
