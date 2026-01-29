import mongoose, { Document, Schema } from 'mongoose';
import { BloodType, OrganType, DonorStatus } from '../config/constants';

/**
 * DonorPledge Interface
 */
export interface IDonorPledge extends Document {
  donorAddress: string; // Reference to User wallet address
  registeredBy?: string; // Wallet address of the person who registered this pledge
  relation?: string; // Relation to registrant: 'self', 'spouse', 'child', 'parent', 'sibling', 'other'
  name: string;
  age: number;
  bloodType: BloodType;
  organs: OrganType[];
  medicalHistoryHash: string; // IPFS hash or SHA256
  blockchainTxHash?: string;
  status: DonorStatus;
  verifiedBy?: string; // Admin wallet address
  verificationNotes?: string;
  contactInfo: string;
  emergencyContact?: {
    name: string;
    phone: string;
    relation: string;
  };
  consentDocument?: string; // IPFS hash
  createdAt: Date;
  verifiedAt?: Date;
  updatedAt: Date;
}

/**
 * DonorPledge Schema
 */
const DonorPledgeSchema = new Schema<IDonorPledge>({
  donorAddress: {
    type: String,
    required: true,
    // REMOVED: unique: true - Allow multiple pledges per wallet (family members)
    lowercase: true,
    match: /^0x[a-fA-F0-9]{40}$/,
    index: true
  },
  
  // NEW: Track who registered this pledge (for family member registrations)
  registeredBy: {
    type: String,
    lowercase: true,
    match: /^0x[a-fA-F0-9]{40}$/,
    index: true
  },
  
  // NEW: Relation of donor to the person registering
  relation: {
    type: String,
    enum: ['self', 'spouse', 'child', 'parent', 'sibling', 'other'],
    default: 'self'
  },
  
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 50
  },
  
  age: {
    type: Number,
    required: true,
    min: 18,
    max: 80
  },
  
  bloodType: {
    type: Number,
    enum: Object.values(BloodType).filter(v => typeof v === 'number'),
    required: true,
    index: true
  },
  
  organs: [{
    type: Number,
    enum: Object.values(OrganType).filter(v => typeof v === 'number'),
    required: true
  }],
  
  medicalHistoryHash: {
    type: String,
    required: true,
    trim: true
  },
  
  blockchainTxHash: {
    type: String,
    trim: true,
    match: /^0x[a-fA-F0-9]{64}$/
  },
  
  status: {
    type: String,
    enum: Object.values(DonorStatus),
    default: DonorStatus.PENDING,
    index: true
  },
  
  verifiedBy: {
    type: String,
    lowercase: true,
    match: /^0x[a-fA-F0-9]{40}$/
  },
  
  verificationNotes: {
    type: String,
    trim: true,
    maxlength: 1000
  },
  
  contactInfo: {
    type: String,
    required: true,
    trim: true
  },
  
  emergencyContact: {
    name: {
      type: String,
      trim: true
    },
    phone: {
      type: String,
      trim: true,
      match: /^\+?[\d\s\-\(\)]+$/
    },
    relation: {
      type: String,
      trim: true
    }
  },
  
  consentDocument: {
    type: String, // IPFS hash
    trim: true
  },
  
  verifiedAt: {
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
DonorPledgeSchema.index({ status: 1, bloodType: 1 });
DonorPledgeSchema.index({ status: 1, organs: 1 });
DonorPledgeSchema.index({ verifiedBy: 1, verifiedAt: 1 });
DonorPledgeSchema.index({ createdAt: 1, status: 1 });

// Pre-save middleware
DonorPledgeSchema.pre('save', function(this: IDonorPledge, next: any) {
  // Ensure donor address is lowercase
  if (this.donorAddress) {
    this.donorAddress = this.donorAddress.toLowerCase();
  }
  
  // Ensure verifiedBy is lowercase if present
  if (this.verifiedBy) {
    this.verifiedBy = this.verifiedBy.toLowerCase();
  }
  
  // Set verifiedAt when status changes to verified
  if (this.isModified('status') && this.status === DonorStatus.VERIFIED && !this.verifiedAt) {
    this.verifiedAt = new Date();
  }
  
  next();
});

// Static methods
DonorPledgeSchema.statics.findByStatus = function(status: DonorStatus) {
  return this.find({ status });
};

DonorPledgeSchema.statics.findByBloodType = function(bloodType: BloodType, status?: DonorStatus) {
  const query: any = { bloodType };
  if (status) {
    query.status = status;
  }
  return this.find(query);
};

DonorPledgeSchema.statics.findByOrganType = function(organType: OrganType, status?: DonorStatus) {
  const query: any = { organs: organType };
  if (status) {
    query.status = status;
  }
  return this.find(query);
};

DonorPledgeSchema.statics.findCompatibleDonors = function(
  bloodType: BloodType, 
  organType: OrganType
) {
  return this.find({
    bloodType,
    organs: organType,
    status: DonorStatus.ACTIVE
  });
};

DonorPledgeSchema.statics.getStatsByStatus = function() {
  return this.aggregate([
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 }
      }
    }
  ]);
};

DonorPledgeSchema.statics.getStatsByBloodType = function() {
  return this.aggregate([
    {
      $group: {
        _id: '$bloodType',
        count: { $sum: 1 }
      }
    }
  ]);
};

// Instance methods
DonorPledgeSchema.methods.verify = function(this: IDonorPledge, adminAddress: string, notes?: string) {
  this.status = DonorStatus.VERIFIED;
  this.verifiedBy = adminAddress.toLowerCase();
  this.verifiedAt = new Date();
  if (notes) {
    this.verificationNotes = notes;
  }
  return this.save();
};

DonorPledgeSchema.methods.activate = function(this: IDonorPledge, txHash: string) {
  this.status = DonorStatus.ACTIVE;
  this.blockchainTxHash = txHash;
  return this.save();
};

DonorPledgeSchema.methods.revoke = function(this: IDonorPledge) {
  this.status = DonorStatus.REVOKED;
  return this.save();
};

DonorPledgeSchema.methods.toSummary = function(this: IDonorPledge) {
  return {
    _id: this._id,
    donorAddress: this.donorAddress,
    name: this.name,
    age: this.age,
    bloodType: this.bloodType,
    organs: this.organs,
    status: this.status,
    verifiedAt: this.verifiedAt,
    createdAt: this.createdAt
  };
};

export const DonorPledge = mongoose.model<IDonorPledge>('DonorPledge', DonorPledgeSchema);