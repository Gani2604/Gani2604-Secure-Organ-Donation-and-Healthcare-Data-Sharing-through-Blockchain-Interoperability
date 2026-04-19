import mongoose, { Document, Schema } from 'mongoose';
import { ZKProofType } from '../config/constants';

/**
 * ZKProof Interface
 */
export interface IZKProof extends Document {
  patientAddress: string;
  proofType: ZKProofType;
  organType?: string;
  // Result fields populated after verification
  proofValid?: boolean;
  eligible?: boolean;
  proofData: {
    proof: any; // ZK proof object
    publicSignals: any[]; // Public signals array
    verificationKey?: any; // Verification key if needed
  };
  verified: boolean;
  verifiedBy?: string; // Doctor wallet address
  verificationNotes?: string;
  metadata: {
    circuitId?: string;
    proofSystem?: 'groth16' | 'plonk' | 'stark';
    constraints?: number;
  };
  createdAt: Date;
  expiresAt: Date;
  verifiedAt?: Date;
  updatedAt: Date;
  // instance helpers
  isExpired: () => boolean;
}

/**
 * ZKProof Schema
 */
const ZKProofSchema = new Schema<IZKProof>({
  patientAddress: {
    type: String,
    required: true,
    lowercase: true,
    match: /^0x[a-fA-F0-9]{40}$/,
    index: true
  },
  
  proofType: {
    type: String,
    enum: Object.values(ZKProofType),
    required: true,
    index: true
  },

  organType: {
    type: String,
    trim: true,
    uppercase: true,
    index: true
  },

  proofValid: {
    type: Boolean,
    default: undefined,
    index: true
  },

  eligible: {
    type: Boolean,
    default: undefined,
    index: true
  },
  
  proofData: {
    proof: {
      type: Schema.Types.Mixed,
      required: true
    },
    publicSignals: [{
      type: Schema.Types.Mixed,
      required: true
    }],
    verificationKey: {
      type: Schema.Types.Mixed
    }
  },
  
  verified: {
    type: Boolean,
    default: false,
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
    maxlength: 500
  },
  
  metadata: {
    circuitId: {
      type: String,
      trim: true
    },
    proofSystem: {
      type: String,
      enum: ['groth16', 'plonk', 'stark'],
      default: 'groth16'
    },
    constraints: {
      type: Number,
      min: 0
    }
  },
  
  expiresAt: {
    type: Date,
    required: true,
    index: false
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

// Compound indexes
ZKProofSchema.index({ patientAddress: 1, proofType: 1, createdAt: -1 });
ZKProofSchema.index({ verified: 1, expiresAt: 1 });
ZKProofSchema.index({ verifiedBy: 1, verifiedAt: -1 }, { sparse: true });

// Pre-save middleware
ZKProofSchema.pre('save', function(this: IZKProof, next: any) {
  // Ensure addresses are lowercase
  if (this.patientAddress) {
    this.patientAddress = this.patientAddress.toLowerCase();
  }
  if (this.verifiedBy) {
    this.verifiedBy = this.verifiedBy.toLowerCase();
  }
  
  // Set verifiedAt when verified status changes to true
  if (this.isModified('verified') && this.verified && !this.verifiedAt) {
    this.verifiedAt = new Date();
  }
  
  next();
});

// Instance methods
ZKProofSchema.methods.verify = function(
  this: IZKProof,
  doctorAddress: string,
  notes?: string
) {
  this.verified = true;
  this.verifiedBy = doctorAddress.toLowerCase();
  this.verifiedAt = new Date();
  if (notes) {
    this.verificationNotes = notes;
  }
  return this.save();
};

ZKProofSchema.methods.isExpired = function(this: IZKProof): boolean {
  return new Date() > this.expiresAt;
};

ZKProofSchema.methods.extendExpiry = function(this: IZKProof, hours: number) {
  this.expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);
  return this.save();
};

ZKProofSchema.methods.toSummary = function(this: IZKProof) {
  return {
    _id: this._id,
    patientAddress: this.patientAddress,
    proofType: this.proofType,
    verified: this.verified,
    verifiedBy: this.verifiedBy,
    metadata: this.metadata,
    createdAt: this.createdAt,
    expiresAt: this.expiresAt,
    verifiedAt: this.verifiedAt,
    isExpired: this.isExpired()
  };
};

// Static methods
ZKProofSchema.statics.findByPatient = function(patientAddress: string) {
  return this.find({ patientAddress: patientAddress.toLowerCase() })
    .sort({ createdAt: -1 });
};

ZKProofSchema.statics.findByType = function(
  proofType: ZKProofType,
  patientAddress?: string
) {
  const query: any = { proofType };
  if (patientAddress) {
    query.patientAddress = patientAddress.toLowerCase();
  }
  return this.find(query).sort({ createdAt: -1 });
};

ZKProofSchema.statics.findVerifiedProofs = function(patientAddress?: string) {
  const query: any = { 
    verified: true,
    expiresAt: { $gt: new Date() }
  };
  if (patientAddress) {
    query.patientAddress = patientAddress.toLowerCase();
  }
  return this.find(query).sort({ verifiedAt: -1 });
};

ZKProofSchema.statics.findExpiredProofs = function() {
  return this.find({
    expiresAt: { $lt: new Date() }
  });
};

ZKProofSchema.statics.findByDoctor = function(doctorAddress: string) {
  return this.find({ 
    verifiedBy: doctorAddress.toLowerCase(),
    verified: true 
  }).sort({ verifiedAt: -1 });
};

ZKProofSchema.statics.getProofStats = function() {
  return this.aggregate([
    {
      $group: {
        _id: {
          proofType: '$proofType',
          verified: '$verified'
        },
        count: { $sum: 1 }
      }
    }
  ]);
};

ZKProofSchema.statics.getVerificationStats = function(doctorAddress?: string) {
  const matchStage: any = { verified: true };
  if (doctorAddress) {
    matchStage.verifiedBy = doctorAddress.toLowerCase();
  }
  
  return this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: '$verifiedBy',
        verificationCount: { $sum: 1 },
        proofTypes: { $addToSet: '$proofType' }
      }
    }
  ]);
};

// TTL index for automatic cleanup of expired proofs
ZKProofSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ZKProof = mongoose.model<IZKProof>('ZKProof', ZKProofSchema);