import mongoose, { Document, Schema } from 'mongoose';
import { OrganType, BloodType, UrgencyLevel, RequestStatus } from '../config/constants';

/**
 * OrganRequest Interface
 */
export interface IOrganRequest extends Document {
  patientAddress: string; // Reference to User wallet address
  patientName?: string; // Patient's full name
  age?: number; // Patient's age
  contactPhone?: string; // Patient's contact phone
  organType: OrganType;
  urgency: UrgencyLevel;
  bloodType: BloodType;
  medicalReport: string; // Encrypted medical report
  medicalReportHash: string; // Hash for blockchain
  matchedDonorId?: string; // Reference to DonorPledge _id
  excludedDonorPledgeIds?: mongoose.Types.ObjectId[]; // DonorPledge _ids rejected for this request
  excludedDonorAddresses?: string[]; // Donor wallet addresses rejected for this request
  blockchainTxHash?: string;
  status: RequestStatus;
  priority: number; // Calculated priority based on urgency and wait time
  hospitalId: string;
  doctorNotes?: string;
  estimatedWaitTime?: number; // In days
  createdAt: Date;
  matchedAt?: Date;
  completedAt?: Date;
  updatedAt: Date;
  // instance helpers
  calculatePriority: () => number;
}

/**
 * OrganRequest Schema
 */
const OrganRequestSchema = new Schema<IOrganRequest>({
  patientAddress: {
    type: String,
    required: true,
    lowercase: true,
    match: /^0x[a-fA-F0-9]{40}$/,
    index: true
  },
  
  patientName: {
    type: String,
    trim: true
  },
  
  age: {
    type: Number,
    min: 0,
    max: 150
  },
  
  contactPhone: {
    type: String,
    trim: true
  },
  
  organType: {
    type: Number,
    enum: Object.values(OrganType).filter(v => typeof v === 'number'),
    required: true,
    index: true
  },
  
  urgency: {
    type: Number,
    enum: Object.values(UrgencyLevel).filter(v => typeof v === 'number'),
    required: true,
    index: true
  },
  
  bloodType: {
    type: Number,
    enum: Object.values(BloodType).filter(v => typeof v === 'number'),
    required: true,
    index: true
  },
  
  medicalReport: {
    type: String,
    required: true // Encrypted data
  },
  
  medicalReportHash: {
    type: String,
    required: true,
    trim: true
  },
  
  matchedDonorId: {
    type: Schema.Types.ObjectId,
    ref: 'DonorPledge',
    index: true
  },

  excludedDonorPledgeIds: {
    type: [Schema.Types.ObjectId],
    ref: 'DonorPledge',
    default: []
  },

  excludedDonorAddresses: {
    type: [String],
    default: [],
    lowercase: true
  },
  
  blockchainTxHash: {
    type: String,
    trim: true,
    match: /^0x[a-fA-F0-9]{64}$/
  },
  
  status: {
    type: String,
    enum: Object.values(RequestStatus),
    default: RequestStatus.PENDING,
    index: true
  },
  
  priority: {
    type: Number,
    default: 0,
    index: true
  },
  
  hospitalId: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  
  doctorNotes: {
    type: String,
    trim: true,
    maxlength: 2000
  },
  
  estimatedWaitTime: {
    type: Number, // Days
    min: 0
  },
  
  matchedAt: {
    type: Date,
    index: true
  },
  
  completedAt: {
    type: Date,
    index: true
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc: any, ret: any) {
      delete ret.__v;
      return ret;
    }
  }
});

// Compound indexes for efficient queries
OrganRequestSchema.index({ status: 1, urgency: 1, createdAt: 1 });
OrganRequestSchema.index({ organType: 1, bloodType: 1, status: 1 });
OrganRequestSchema.index({ hospitalId: 1, status: 1 });
OrganRequestSchema.index({ priority: -1, createdAt: 1 });
OrganRequestSchema.index({ patientAddress: 1, status: 1 });
OrganRequestSchema.index({ status: 1, excludedDonorPledgeIds: 1 });

// Pre-save middleware
OrganRequestSchema.pre('save', function(this: IOrganRequest, next: any) {
  // Ensure patient address is lowercase
  if (this.patientAddress) {
    this.patientAddress = this.patientAddress.toLowerCase();
  }
  
  // Calculate priority based on urgency and time waiting
  this.calculatePriority();
  
  // Set timestamps for status changes
  if (this.isModified('status')) {
    if (this.status === RequestStatus.MATCHED && !this.matchedAt) {
      this.matchedAt = new Date();
    } else if (this.status === RequestStatus.COMPLETED && !this.completedAt) {
      this.completedAt = new Date();
    }
  }
  
  next();
});

// Instance methods
OrganRequestSchema.methods.calculatePriority = function(this: IOrganRequest) {
  const urgencyWeight = {
    [UrgencyLevel.LOW]: 1,
    [UrgencyLevel.MEDIUM]: 2,
    [UrgencyLevel.HIGH]: 3,
    [UrgencyLevel.CRITICAL]: 4
  };
  
  const daysSinceCreated = this.createdAt ? 
    Math.floor((Date.now() - this.createdAt.getTime()) / (1000 * 60 * 60 * 24)) : 0;
  
  // Priority formula: urgency weight * 1000 + days waiting
  this.priority = (urgencyWeight[this.urgency] * 1000) + daysSinceCreated;
  return this.priority;
};

OrganRequestSchema.methods.matchWithDonor = function(
  this: IOrganRequest, 
  donorId: string, 
  txHash: string
) {
  this.matchedDonorId = donorId;
  this.status = RequestStatus.MATCHED;
  this.matchedAt = new Date();
  this.blockchainTxHash = txHash;
  return this.save();
};

OrganRequestSchema.methods.complete = function(this: IOrganRequest) {
  this.status = RequestStatus.COMPLETED;
  this.completedAt = new Date();
  return this.save();
};

OrganRequestSchema.methods.cancel = function(this: IOrganRequest, reason?: string) {
  this.status = RequestStatus.CANCELLED;
  if (reason) {
    this.doctorNotes = (this.doctorNotes || '') + `\nCancelled: ${reason}`;
  }
  return this.save();
};

OrganRequestSchema.methods.updateWaitTime = function(this: IOrganRequest, days: number) {
  this.estimatedWaitTime = days;
  return this.save();
};

OrganRequestSchema.methods.toSummary = function(this: IOrganRequest) {
  return {
    _id: this._id,
    patientAddress: this.patientAddress,
    organType: this.organType,
    urgency: this.urgency,
    bloodType: this.bloodType,
    status: this.status,
    priority: this.priority,
    hospitalId: this.hospitalId,
    estimatedWaitTime: this.estimatedWaitTime,
    createdAt: this.createdAt,
    matchedAt: this.matchedAt,
    completedAt: this.completedAt
  };
};

// Static methods
OrganRequestSchema.statics.findByStatus = function(status: RequestStatus) {
  return this.find({ status });
};

OrganRequestSchema.statics.findByOrganType = function(organType: OrganType, status?: RequestStatus) {
  const query: any = { organType };
  if (status) {
    query.status = status;
  }
  return this.find(query);
};

OrganRequestSchema.statics.findByUrgency = function(urgency: UrgencyLevel, status?: RequestStatus) {
  const query: any = { urgency };
  if (status) {
    query.status = status;
  }
  return this.find(query).sort({ priority: -1, createdAt: 1 });
};

OrganRequestSchema.statics.findByHospital = function(hospitalId: string, status?: RequestStatus) {
  const query: any = { hospitalId };
  if (status) {
    query.status = status;
  }
  return this.find(query);
};

OrganRequestSchema.statics.findPendingByPriority = function() {
  return this.find({ status: RequestStatus.PENDING })
    .sort({ priority: -1, createdAt: 1 });
};

OrganRequestSchema.statics.findCompatibleRequests = function(
  bloodType: BloodType,
  organType: OrganType
) {
  return this.find({
    bloodType,
    organType,
    status: RequestStatus.PENDING
  }).sort({ priority: -1, createdAt: 1 });
};

OrganRequestSchema.statics.getStatsByStatus = function() {
  return this.aggregate([
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 }
      }
    }
  ]);
};

OrganRequestSchema.statics.getStatsByOrganType = function() {
  return this.aggregate([
    {
      $group: {
        _id: '$organType',
        count: { $sum: 1 }
      }
    }
  ]);
};

OrganRequestSchema.statics.getAverageWaitTime = function(organType?: OrganType) {
  const matchStage: any = {
    status: RequestStatus.MATCHED,
    createdAt: { $exists: true },
    matchedAt: { $exists: true }
  };
  
  if (organType !== undefined) {
    matchStage.organType = organType;
  }
  
  return this.aggregate([
    { $match: matchStage },
    {
      $project: {
        waitDays: {
          $divide: [
            { $subtract: ['$matchedAt', '$createdAt'] },
            1000 * 60 * 60 * 24
          ]
        }
      }
    },
    {
      $group: {
        _id: null,
        averageWaitDays: { $avg: '$waitDays' }
      }
    }
  ]);
};

export const OrganRequest = mongoose.model<IOrganRequest>('OrganRequest', OrganRequestSchema);