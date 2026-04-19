import mongoose, { Document, Schema } from 'mongoose';

/**
 * EHRRecord Interface
 */
export interface IEHRRecord extends Document {
  patientAddress: string; // Reference to User wallet address
  encryptedData: string; // AES-256 encrypted JSON
  dataHash: string; // SHA256 hash for blockchain verification
  uploadedBy: string; // Doctor wallet address
  consentedDoctors: string[]; // Array of doctor addresses with access
  blockchainTxHash?: string;
  fhirData?: any; // FHIR R4 format JSON
  title: string;
  description: string;
  category: 'diagnostic' | 'treatment' | 'prescription' | 'imaging' | 'lab_results' | 'general';
  ipfsHash?: string; // IPFS hash for document storage
  accessLog: Array<{
    doctorAddress: string;
    accessedAt: Date;
    purpose: string;
  }>;
  createdAt: Date;
  lastAccessedAt?: Date;
  expiryDate?: Date;
  updatedAt: Date;
  // instance helpers
  isExpired: () => boolean;
}

/**
 * EHRRecord Schema
 */
const EHRRecordSchema = new Schema<IEHRRecord>({
  patientAddress: {
    type: String,
    required: true,
    lowercase: true,
    match: /^0x[a-fA-F0-9]{40}$/,
    index: true
  },
  
  encryptedData: {
    type: String,
    required: true
  },
  
  dataHash: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  
  uploadedBy: {
    type: String,
    required: true,
    lowercase: true,
    match: /^0x[a-fA-F0-9]{40}$/,
    index: true
  },
  
  consentedDoctors: [{
    type: String,
    lowercase: true,
    match: /^0x[a-fA-F0-9]{40}$/
  }],
  
  blockchainTxHash: {
    type: String,
    trim: true,
    match: /^0x[a-fA-F0-9]{64}$/
  },
  
  fhirData: {
    type: Schema.Types.Mixed // Flexible JSON structure for FHIR
  },
  
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  
  description: {
    type: String,
    trim: true,
    maxlength: 1000
  },
  
  category: {
    type: String,
    enum: ['diagnostic', 'treatment', 'prescription', 'imaging', 'lab_results', 'general'],
    default: 'general',
    index: true
  },
  
  ipfsHash: {
    type: String,
    trim: true
  },
  
  accessLog: [{
    doctorAddress: {
      type: String,
      required: true,
      lowercase: true,
      match: /^0x[a-fA-F0-9]{40}$/
    },
    accessedAt: {
      type: Date,
      default: Date.now
    },
    purpose: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    }
  }],
  
  lastAccessedAt: {
    type: Date,
    index: true
  },
  
  expiryDate: {
    type: Date,
    index: false
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc: any, ret: any) {
      delete ret.encryptedData; // Don't expose encrypted data in JSON
      delete ret.__v;
      return ret;
    }
  }
});

// Compound indexes
EHRRecordSchema.index({ patientAddress: 1, category: 1, createdAt: -1 });
EHRRecordSchema.index({ uploadedBy: 1, createdAt: -1 });
EHRRecordSchema.index({ consentedDoctors: 1, category: 1 });
EHRRecordSchema.index({ expiryDate: 1 }, { sparse: true });

// Pre-save middleware
EHRRecordSchema.pre('save', function(this: IEHRRecord, next: any) {
  // Ensure addresses are lowercase
  if (this.patientAddress) {
    this.patientAddress = this.patientAddress.toLowerCase();
  }
  if (this.uploadedBy) {
    this.uploadedBy = this.uploadedBy.toLowerCase();
  }
  
  // Ensure consented doctors are lowercase
  if (this.consentedDoctors) {
    this.consentedDoctors = this.consentedDoctors.map(addr => addr.toLowerCase());
  }
  
  next();
});

// Instance methods
EHRRecordSchema.methods.grantConsent = function(this: IEHRRecord, doctorAddress: string) {
  const lowerDoctorAddress = doctorAddress.toLowerCase();
  if (!this.consentedDoctors.includes(lowerDoctorAddress)) {
    this.consentedDoctors.push(lowerDoctorAddress);
  }
  return this.save();
};

EHRRecordSchema.methods.revokeConsent = function(this: IEHRRecord, doctorAddress: string) {
  const lowerDoctorAddress = doctorAddress.toLowerCase();
  this.consentedDoctors = this.consentedDoctors.filter(addr => addr !== lowerDoctorAddress);
  return this.save();
};

EHRRecordSchema.methods.logAccess = function(
  this: IEHRRecord,
  doctorAddress: string,
  purpose: string
) {
  this.accessLog.push({
    doctorAddress: doctorAddress.toLowerCase(),
    accessedAt: new Date(),
    purpose
  });
  this.lastAccessedAt = new Date();
  return this.save();
};

EHRRecordSchema.methods.hasConsent = function(this: IEHRRecord, doctorAddress: string): boolean {
  return this.consentedDoctors.includes(doctorAddress.toLowerCase());
};

EHRRecordSchema.methods.isExpired = function(this: IEHRRecord): boolean {
  return this.expiryDate ? new Date() > this.expiryDate : false;
};

EHRRecordSchema.methods.setExpiry = function(this: IEHRRecord, days: number) {
  this.expiryDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return this.save();
};

EHRRecordSchema.methods.toSummary = function(this: IEHRRecord) {
  return {
    _id: this._id,
    patientAddress: this.patientAddress,
    title: this.title,
    description: this.description,
    category: this.category,
    uploadedBy: this.uploadedBy,
    consentedDoctors: this.consentedDoctors,
    lastAccessedAt: this.lastAccessedAt,
    createdAt: this.createdAt,
    expiryDate: this.expiryDate,
    isExpired: this.isExpired()
  };
};

// Static methods
EHRRecordSchema.statics.findByPatient = function(patientAddress: string) {
  return this.find({ patientAddress: patientAddress.toLowerCase() })
    .sort({ createdAt: -1 });
};

EHRRecordSchema.statics.findByDoctor = function(doctorAddress: string) {
  return this.find({
    $or: [
      { uploadedBy: doctorAddress.toLowerCase() },
      { consentedDoctors: doctorAddress.toLowerCase() }
    ]
  }).sort({ createdAt: -1 });
};

EHRRecordSchema.statics.findByCategory = function(
  category: string,
  patientAddress?: string
) {
  const query: any = { category };
  if (patientAddress) {
    query.patientAddress = patientAddress.toLowerCase();
  }
  return this.find(query).sort({ createdAt: -1 });
};

EHRRecordSchema.statics.findWithConsent = function(
  patientAddress: string,
  doctorAddress: string
) {
  return this.find({
    patientAddress: patientAddress.toLowerCase(),
    consentedDoctors: doctorAddress.toLowerCase()
  }).sort({ createdAt: -1 });
};

EHRRecordSchema.statics.findExpiredRecords = function() {
  return this.find({
    expiryDate: { $lt: new Date() }
  });
};

EHRRecordSchema.statics.getAccessStats = function(patientAddress: string) {
  return this.aggregate([
    { $match: { patientAddress: patientAddress.toLowerCase() } },
    { $unwind: '$accessLog' },
    {
      $group: {
        _id: '$accessLog.doctorAddress',
        accessCount: { $sum: 1 },
        lastAccess: { $max: '$accessLog.accessedAt' }
      }
    }
  ]);
};

EHRRecordSchema.statics.getCategoryStats = function(patientAddress?: string) {
  const matchStage: any = {};
  if (patientAddress) {
    matchStage.patientAddress = patientAddress.toLowerCase();
  }
  
  return this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: '$category',
        count: { $sum: 1 }
      }
    }
  ]);
};

export const EHRRecord = mongoose.model<IEHRRecord>('EHRRecord', EHRRecordSchema);