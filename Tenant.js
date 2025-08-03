const mongoose = require('mongoose');

const tenantSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    maxlength: [50, 'First name cannot exceed 50 characters']
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    maxlength: [50, 'Last name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  phone: {
    type: String,
    required: [true, 'Phone number is required'],
    trim: true
  },
  dateOfBirth: {
    type: Date,
    required: [true, 'Date of birth is required']
  },
  emergencyContact: {
    name: {
      type: String,
      required: [true, 'Emergency contact name is required'],
      trim: true
    },
    relationship: {
      type: String,
      required: [true, 'Emergency contact relationship is required'],
      trim: true
    },
    phone: {
      type: String,
      required: [true, 'Emergency contact phone is required'],
      trim: true
    }
  },
  employment: {
    employer: {
      type: String,
      trim: true
    },
    position: {
      type: String,
      trim: true
    },
    monthlyIncome: {
      type: Number,
      min: [0, 'Monthly income cannot be negative']
    },
    employmentType: {
      type: String,
      enum: ['full-time', 'part-time', 'contract', 'self-employed', 'unemployed', 'retired'],
      default: 'full-time'
    }
  },
  lease: {
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: [true, 'Property is required']
    },
    unit: {
      type: String,
      required: [true, 'Unit is required'],
      trim: true
    },
    startDate: {
      type: Date,
      required: [true, 'Lease start date is required']
    },
    endDate: {
      type: Date,
      required: [true, 'Lease end date is required']
    },
    monthlyRent: {
      type: Number,
      required: [true, 'Monthly rent is required'],
      min: [0, 'Monthly rent cannot be negative']
    },
    securityDeposit: {
      type: Number,
      required: [true, 'Security deposit is required'],
      min: [0, 'Security deposit cannot be negative']
    },
    leaseDocument: {
      type: String, // URL to lease document
      default: null
    }
  },
  status: {
    type: String,
    enum: ['active', 'pending', 'expired', 'terminated'],
    default: 'pending'
  },
  paymentInfo: {
    preferredMethod: {
      type: String,
      enum: ['bank-transfer', 'credit-card', 'debit-card', 'cash', 'check'],
      default: 'bank-transfer'
    },
    bankAccount: {
      accountNumber: String,
      routingNumber: String,
      bankName: String
    },
    autoPayEnabled: {
      type: Boolean,
      default: false
    }
  },
  documents: [{
    type: {
      type: String,
      enum: ['id', 'income-proof', 'reference', 'lease', 'other'],
      required: true
    },
    name: {
      type: String,
      required: true
    },
    url: {
      type: String,
      required: true
    },
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  notes: [{
    content: {
      type: String,
      required: true
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    addedAt: {
      type: Date,
      default: Date.now
    },
    category: {
      type: String,
      enum: ['general', 'payment', 'maintenance', 'complaint', 'violation'],
      default: 'general'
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

// Virtual for full name
tenantSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for age
tenantSchema.virtual('age').get(function() {
  if (!this.dateOfBirth) return null;
  const today = new Date();
  const birthDate = new Date(this.dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
});

// Virtual for lease duration in months
tenantSchema.virtual('leaseDurationMonths').get(function() {
  if (!this.lease.startDate || !this.lease.endDate) return null;
  const start = new Date(this.lease.startDate);
  const end = new Date(this.lease.endDate);
  return Math.round((end - start) / (1000 * 60 * 60 * 24 * 30.44)); // Average days per month
});

// Indexes
tenantSchema.index({ email: 1 });
tenantSchema.index({ 'lease.property': 1 });
tenantSchema.index({ 'lease.unit': 1 });
tenantSchema.index({ status: 1 });
tenantSchema.index({ isActive: 1 });
tenantSchema.index({ 'lease.startDate': 1 });
tenantSchema.index({ 'lease.endDate': 1 });

// Pre-save middleware
tenantSchema.pre('save', function(next) {
  // Validate lease dates
  if (this.lease.startDate && this.lease.endDate) {
    if (this.lease.startDate >= this.lease.endDate) {
      return next(new Error('Lease end date must be after start date'));
    }
  }
  
  // Auto-update status based on lease dates
  if (this.lease.endDate && new Date() > this.lease.endDate) {
    this.status = 'expired';
  }
  
  next();
});

// Static methods
tenantSchema.statics.getActiveCount = function() {
  return this.countDocuments({ status: 'active', isActive: true });
};

tenantSchema.statics.getExpiringLeases = function(days = 30) {
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + days);
  
  return this.find({
    'lease.endDate': { $lte: futureDate, $gte: new Date() },
    status: 'active',
    isActive: true
  }).populate('lease.property');
};

tenantSchema.statics.getByProperty = function(propertyId) {
  return this.find({
    'lease.property': propertyId,
    isActive: true
  }).populate('lease.property');
};

module.exports = mongoose.model('Tenant', tenantSchema);
