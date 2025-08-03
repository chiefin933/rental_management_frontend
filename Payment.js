const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  tenant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: [true, 'Tenant is required']
  },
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
  type: {
    type: String,
    enum: ['rent', 'deposit', 'late-fee', 'pet-fee', 'parking-fee', 'utility', 'maintenance', 'other'],
    required: [true, 'Payment type is required'],
    default: 'rent'
  },
  amount: {
    type: Number,
    required: [true, 'Payment amount is required'],
    min: [0, 'Payment amount cannot be negative']
  },
  dueDate: {
    type: Date,
    required: [true, 'Due date is required']
  },
  paidDate: {
    type: Date,
    default: null
  },
  status: {
    type: String,
    enum: ['pending', 'paid', 'overdue', 'partial', 'cancelled', 'refunded'],
    default: 'pending'
  },
  paymentMethod: {
    type: String,
    enum: ['bank-transfer', 'credit-card', 'debit-card', 'cash', 'check', 'online', 'mobile-app'],
    default: 'online'
  },
  transactionId: {
    type: String,
    sparse: true,
    trim: true
  },
  reference: {
    type: String,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  breakdown: {
    baseAmount: {
      type: Number,
      default: 0
    },
    lateFee: {
      type: Number,
      default: 0
    },
    processingFee: {
      type: Number,
      default: 0
    },
    discount: {
      type: Number,
      default: 0
    },
    tax: {
      type: Number,
      default: 0
    }
  },
  recurringPayment: {
    isRecurring: {
      type: Boolean,
      default: false
    },
    frequency: {
      type: String,
      enum: ['monthly', 'quarterly', 'semi-annually', 'annually'],
      default: 'monthly'
    },
    nextDueDate: Date,
    endDate: Date
  },
  processedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  receipt: {
    number: {
      type: String,
      unique: true,
      sparse: true
    },
    url: String,
    generatedAt: Date
  },
  notifications: [{
    type: {
      type: String,
      enum: ['reminder', 'overdue', 'confirmation', 'receipt'],
      required: true
    },
    sentAt: {
      type: Date,
      default: Date.now
    },
    method: {
      type: String,
      enum: ['email', 'sms', 'push', 'mail'],
      required: true
    },
    status: {
      type: String,
      enum: ['sent', 'delivered', 'failed', 'pending'],
      default: 'pending'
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
    }
  }],
  refund: {
    amount: {
      type: Number,
      default: 0
    },
    reason: String,
    processedAt: Date,
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for days overdue
paymentSchema.virtual('daysOverdue').get(function() {
  if (this.status !== 'overdue' || !this.dueDate) return 0;
  const today = new Date();
  const diffTime = today - this.dueDate;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for total amount (including fees)
paymentSchema.virtual('totalAmount').get(function() {
  const breakdown = this.breakdown;
  return breakdown.baseAmount + breakdown.lateFee + breakdown.processingFee + breakdown.tax - breakdown.discount;
});

// Virtual for payment status display
paymentSchema.virtual('statusDisplay').get(function() {
  switch (this.status) {
    case 'pending':
      return this.dueDate < new Date() ? 'Overdue' : 'Pending';
    case 'paid':
      return 'Paid';
    case 'partial':
      return 'Partially Paid';
    case 'overdue':
      return 'Overdue';
    case 'cancelled':
      return 'Cancelled';
    case 'refunded':
      return 'Refunded';
    default:
      return this.status;
  }
});

// Indexes
paymentSchema.index({ tenant: 1 });
paymentSchema.index({ property: 1 });
paymentSchema.index({ unit: 1 });
paymentSchema.index({ status: 1 });
paymentSchema.index({ dueDate: 1 });
paymentSchema.index({ paidDate: 1 });
paymentSchema.index({ type: 1 });
paymentSchema.index({ isActive: 1 });

// Compound indexes
paymentSchema.index({ tenant: 1, status: 1 });
paymentSchema.index({ property: 1, status: 1 });
paymentSchema.index({ dueDate: 1, status: 1 });
paymentSchema.index({ status: 1, dueDate: 1 });

// Pre-save middleware
paymentSchema.pre('save', function(next) {
  // Auto-update status based on due date
  if (this.status === 'pending' && this.dueDate < new Date()) {
    this.status = 'overdue';
  }
  
  // Calculate total amount if breakdown is provided
  if (this.breakdown) {
    const total = this.breakdown.baseAmount + this.breakdown.lateFee + 
                  this.breakdown.processingFee + this.breakdown.tax - this.breakdown.discount;
    if (total !== this.amount) {
      this.amount = total;
    }
  }
  
  // Generate receipt number if payment is paid and no receipt exists
  if (this.status === 'paid' && this.paidDate && !this.receipt.number) {
    this.receipt.number = `RCP-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    this.receipt.generatedAt = new Date();
  }
  
  next();
});

// Static methods
paymentSchema.statics.getOverduePayments = function() {
  return this.find({
    status: { $in: ['pending', 'overdue'] },
    dueDate: { $lt: new Date() },
    isActive: true
  }).populate('tenant property');
};

paymentSchema.statics.getUpcomingPayments = function(days = 7) {
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + days);
  
  return this.find({
    status: 'pending',
    dueDate: { $gte: new Date(), $lte: futureDate },
    isActive: true
  }).populate('tenant property');
};

paymentSchema.statics.getPaymentsByTenant = function(tenantId, startDate, endDate) {
  const query = { tenant: tenantId, isActive: true };
  
  if (startDate || endDate) {
    query.dueDate = {};
    if (startDate) query.dueDate.$gte = new Date(startDate);
    if (endDate) query.dueDate.$lte = new Date(endDate);
  }
  
  return this.find(query).populate('property').sort({ dueDate: -1 });
};

paymentSchema.statics.getPaymentsByProperty = function(propertyId, startDate, endDate) {
  const query = { property: propertyId, isActive: true };
  
  if (startDate || endDate) {
    query.dueDate = {};
    if (startDate) query.dueDate.$gte = new Date(startDate);
    if (endDate) query.dueDate.$lte = new Date(endDate);
  }
  
  return this.find(query).populate('tenant').sort({ dueDate: -1 });
};

paymentSchema.statics.getFinancialSummary = function(startDate, endDate) {
  const matchStage = { isActive: true };
  
  if (startDate || endDate) {
    matchStage.paidDate = {};
    if (startDate) matchStage.paidDate.$gte = new Date(startDate);
    if (endDate) matchStage.paidDate.$lte = new Date(endDate);
  }
  
  return this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: null,
        totalPaid: {
          $sum: {
            $cond: [{ $eq: ['$status', 'paid'] }, '$amount', 0]
          }
        },
        totalPending: {
          $sum: {
            $cond: [{ $eq: ['$status', 'pending'] }, '$amount', 0]
          }
        },
        totalOverdue: {
          $sum: {
            $cond: [{ $eq: ['$status', 'overdue'] }, '$amount', 0]
          }
        },
        totalRefunded: {
          $sum: {
            $cond: [{ $eq: ['$status', 'refunded'] }, '$refund.amount', 0]
          }
        },
        paymentCount: { $sum: 1 },
        paidCount: {
          $sum: {
            $cond: [{ $eq: ['$status', 'paid'] }, 1, 0]
          }
        },
        overdueCount: {
          $sum: {
            $cond: [{ $eq: ['$status', 'overdue'] }, 1, 0]
          }
        }
      }
    },
    {
      $project: {
        _id: 0,
        totalPaid: 1,
        totalPending: 1,
        totalOverdue: 1,
        totalRefunded: 1,
        paymentCount: 1,
        paidCount: 1,
        overdueCount: 1,
        collectionRate: {
          $round: [
            { $multiply: [{ $divide: ['$paidCount', '$paymentCount'] }, 100] },
            2
          ]
        }
      }
    }
  ]);
};

paymentSchema.statics.getMonthlyRevenue = function(year) {
  return this.aggregate([
    {
      $match: {
        status: 'paid',
        isActive: true,
        paidDate: {
          $gte: new Date(`${year}-01-01`),
          $lt: new Date(`${year + 1}-01-01`)
        }
      }
    },
    {
      $group: {
        _id: { $month: '$paidDate' },
        revenue: { $sum: '$amount' },
        count: { $sum: 1 }
      }
    },
    {
      $project: {
        month: '$_id',
        revenue: 1,
        count: 1,
        _id: 0
      }
    },
    { $sort: { month: 1 } }
  ]);
};

// Instance methods
paymentSchema.methods.markAsPaid = function(paymentMethod, transactionId, processedBy) {
  this.status = 'paid';
  this.paidDate = new Date();
  this.paymentMethod = paymentMethod;
  this.transactionId = transactionId;
  this.processedBy = processedBy;
  return this.save();
};

paymentSchema.methods.addNote = function(content, addedBy) {
  this.notes.push({
    content,
    addedBy,
    addedAt: new Date()
  });
  return this.save();
};

paymentSchema.methods.processRefund = function(amount, reason, processedBy) {
  this.refund = {
    amount,
    reason,
    processedAt: new Date(),
    processedBy
  };
  this.status = 'refunded';
  return this.save();
};

module.exports = mongoose.model('Payment', paymentSchema);
