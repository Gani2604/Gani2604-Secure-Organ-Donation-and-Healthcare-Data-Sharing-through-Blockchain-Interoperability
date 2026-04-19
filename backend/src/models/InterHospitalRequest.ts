import mongoose, { Document, Schema } from 'mongoose';

/**
 * Inter-Hospital Request Model
 * For ZKP-based privacy-preserving data requests between hospitals
 */

export interface IInterHospitalRequest extends Document {
  requestId: string;
  
  // Old structure (backward compatibility)
  requestorHospitalId?: string;  // Hospital making the request (Admin2)
  requestorHospitalName?: string;
  requestorAdminAddress?: string;
  targetHospitalId?: string;     // Hospital being requested (Admin1)
  targetHospitalName?: string;
  
  // New ZKP structure
  requestingHospital?: {
    hospitalId: string;
    name: string;
    publicKey: string;
  };
  donorHospital?: {
    hospitalId: string;
    name: string;
    publicKey: string;
  };
  donorProofId?: string;
  recipientProofId?: string;
  donorProofVerified?: boolean;
  recipientProofVerified?: boolean;
  
  requestType?: 'organ' | 'donor' | 'ehr' | 'emergency';
  urgency?: 'low' | 'medium' | 'high' | 'critical';
  organType?: string;
  urgencyLevel?: string;
  medicalJustification?: string;
  requestTimestamp?: Date;
  digitalSignature?: string;
  
  // ZKP proof details
  zkpProof?: {
    proof: string;              // Generated ZKP proof
    publicSignals: string[];    // Public inputs visible on chain
    verificationKey: string;    // Verification key for this proof
    proofType: 'eligibility' | 'compatibility' | 'medical-privacy' | 'ehr-direct';
  };
  
  // Request details (what they're looking for)
  requestDetails?: {
    organType?: string;
    bloodType?: string;
    patientId?: string;
    patientName?: string;    // For EHR requests
    patientAge?: number;     // For EHR requests
    condition?: string;
    additionalInfo?: string;
  };
  
  // Response from target hospital
  status: 'pending' | 'approved' | 'rejected' | 'fulfilled' | 'expired' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'PENDING_FILES';
  responseData?: {
    approved: boolean;
    sharedDataHash?: string;    // Hash of shared data
    accessToken?: string;        // Temporary access token
    expiresAt?: Date;
    remarks?: string;
  };
  
  // New approval structure
  approval?: {
    approved: boolean;
    approvedBy: string;
    approvalTimestamp: Date;
    remarks?: string;
  };
  reviewedBy?: string;
  reviewTimestamp?: Date;
  reviewNotes?: string;
  
  // Shared data structure
  sharedData?: {
    encryptedPayload: string;
    encryptionMethod: string;
    sharedAt: Date;
  };
  
  respondedBy?: string;          // Admin wallet who responded
  respondedAt?: Date;
  
  // Audit trail
  createdAt: Date;
  updatedAt: Date;
  expiresAt?: Date;               // Auto-expire after 48 hours
}

const InterHospitalRequestSchema: Schema = new Schema({
  requestId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  // Old structure
  requestorHospitalId: { type: String, index: true },
  requestorHospitalName: { type: String },
  requestorAdminAddress: { type: String },
  targetHospitalId: { type: String, index: true },
  targetHospitalName: { type: String },
  
  // New ZKP structure
  requestingHospital: {
    hospitalId: { type: String },
    name: { type: String },
    publicKey: { type: String }
  },
  donorHospital: {
    hospitalId: { type: String },
    name: { type: String },
    publicKey: { type: String }
  },
  donorProofId: { type: String },
  recipientProofId: { type: String },
  donorProofVerified: { type: Boolean, default: false },
  recipientProofVerified: { type: Boolean, default: false },
  organType: { type: String },
  urgencyLevel: { type: String },
  medicalJustification: { type: String },
  requestTimestamp: { type: Date },
  digitalSignature: { type: String },
  
  requestType: {
    type: String,
    enum: ['organ', 'donor', 'ehr', 'emergency']
  },
  urgency: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  zkpProof: {
    proof: { type: String },
    publicSignals: [{ type: String }],
    verificationKey: { type: String },
    proofType: {
      type: String,
      enum: ['eligibility', 'compatibility', 'medical-privacy', 'ehr-direct']
    }
  },
  requestDetails: {
    organType: { type: String },
    bloodType: { type: String },
    patientId: { type: String },
    patientName: { type: String },    // For EHR requests
    patientAge: { type: Number },     // For EHR requests
    condition: { type: String },
    additionalInfo: { type: String }
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'fulfilled', 'expired', 'PENDING', 'APPROVED', 'REJECTED', 'PENDING_FILES'],
    default: 'PENDING'
  },
  responseData: {
    approved: { type: Boolean },
    sharedDataHash: { type: String },
    accessToken: { type: String },
    expiresAt: { type: Date },
    remarks: { type: String }
  },
  approval: {
    approved: { type: Boolean },
    approvedBy: { type: String },
    approvalTimestamp: { type: Date },
    remarks: { type: String }
  },
  reviewedBy: { type: String },
  reviewTimestamp: { type: Date },
  reviewNotes: { type: String },
  sharedData: {
    encryptedPayload: { type: String },
    encryptionMethod: { type: String },
    sharedAt: { type: Date }
  },
  respondedBy: { type: String },
  respondedAt: { type: Date },
  expiresAt: { type: Date, index: true }
}, {
  timestamps: true
});

// Indexes for efficient queries
InterHospitalRequestSchema.index({ requestorHospitalId: 1, status: 1 });
InterHospitalRequestSchema.index({ targetHospitalId: 1, status: 1 });
InterHospitalRequestSchema.index({ status: 1, expiresAt: 1 });
InterHospitalRequestSchema.index({ createdAt: -1 });

// Auto-expire requests after 48 hours
InterHospitalRequestSchema.pre('save', function(next) {
  if (this.isNew && !this.expiresAt) {
    this.expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  }
  next();
});

// Static method to find pending requests for a hospital
InterHospitalRequestSchema.statics.findPendingForHospital = function(hospitalId: string) {
  return this.find({
    targetHospitalId: hospitalId,
    status: 'pending',
    expiresAt: { $gt: new Date() }
  }).sort({ urgency: -1, createdAt: -1 });
};

// Static method to find requests sent by a hospital
InterHospitalRequestSchema.statics.findRequestsByHospital = function(hospitalId: string) {
  return this.find({
    requestorHospitalId: hospitalId
  }).sort({ createdAt: -1 });
};

export default mongoose.model<IInterHospitalRequest>('InterHospitalRequest', InterHospitalRequestSchema);
