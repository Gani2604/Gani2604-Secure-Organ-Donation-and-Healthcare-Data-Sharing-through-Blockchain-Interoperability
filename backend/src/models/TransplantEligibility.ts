/**
 * Transplant Eligibility Model
 * Stores ZKP proofs for patient transplant eligibility (Situation 2: Patient-to-Doctor)
 */

import mongoose, { Schema, Document } from 'mongoose';

export interface ITransplantEligibility extends Document {
  // Patient reference (commitment, not actual identity)
  patientCommitment: string; // SHA-256 hash of patient identity
  patientHospitalId?: string; // Optional - patient may be at different hospital
  
  // Transplant type
  transplantType: 'kidney' | 'liver' | 'heart' | 'lung' | 'pancreas' | 'other';
  
  // ZKP Proof components
  zkpProof: {
    commitment: {
      C_eGFR?: string;
      C_age?: string;
      C_hemoglobin?: string;
      C_cleared?: string;
      [key: string]: string | undefined;
    };
    response: {
      s_eGFR?: string;
      s_age?: string;
      s_hemoglobin?: string;
      s_cleared?: string;
      [key: string]: string | undefined;
    };
    challenge: string;
    publicInputs: {
      criteriaType: string;
      eligibilityStatus: 'MEETS_ALL_CRITERIA' | 'PARTIAL' | 'REQUIRES_REVIEW';
      timestamp: number;
      expiresAt: number;
      patientCommitment: string;
    };
  };
  
  // Range proofs (proving values are in acceptable ranges without revealing exact values)
  rangeProofs?: {
    eGFR_inRange?: {
      bitCommitments: string[];
      binaryProofs: Array<{
        commitment: string;
        challenge: string;
        response: string;
      }>;
      rangeBounds: {
        min: number;
        max: number;
      };
    };
    age_inRange?: {
      bitCommitments: string[];
      binaryProofs: Array<{
        commitment: string;
        challenge: string;
        response: string;
      }>;
      rangeBounds: {
        min: number;
        max: number;
      };
    };
    hemoglobin_inRange?: {
      bitCommitments: string[];
      binaryProofs: Array<{
        commitment: string;
        challenge: string;
        response: string;
      }>;
      rangeBounds: {
        min: number;
        max: number;
      };
    };
    [key: string]: any;
  };
  
  // Medical record proofs
  medicalRecordProofs: {
    blockchainHashes: string[]; // EHR hashes on blockchain
    clearanceProofs: string[]; // Medical clearance proof hashes
    signatureChainValid: boolean;
  };
  
  // EHR Reference (on blockchain)
  ehrBlockchainHash: string;
  ehrContractAddress?: string;
  
  // Digital signature (patient signs their own proof)
  patientSignature: string;
  
  // Verification history
  verifications: Array<{
    verifiedBy: string; // Doctor/Hospital ID
    verifiedAt: Date;
    verificationResult: 'VERIFIED' | 'REJECTED' | 'NEEDS_MORE_INFO';
    verifierSignature?: string;
    remarks?: string;
  }>;
  
  // Additional proofs (if doctor requests more specific verification)
  additionalProofs: Array<{
    parameterName: string; // e.g., 'potassium', 'blood_pressure'
    proof: {
      commitment: { [key: string]: string };
      response: { [key: string]: string };
      challenge: string;
      rangeProof?: any;
    };
    requestedBy: string;
    providedAt: Date;
  }>;
  
  // Status
  status: 'pending' | 'verified' | 'rejected' | 'expired' | 'additional_info_required';
  
  // Cross-hospital verification
  crossHospitalVerification?: {
    requestedFrom: string[]; // Hospital IDs
    responses: Array<{
      hospitalId: string;
      verified: boolean;
      timestamp: Date;
      signature: string;
    }>;
  };
  
  // Metadata
  createdAt: Date;
  expiresAt: Date;
  lastVerified?: Date;
}

const TransplantEligibilitySchema = new Schema<ITransplantEligibility>(
  {
    patientCommitment: {
      type: String,
      required: true,
      index: true,
      unique: true
    },
    patientHospitalId: {
      type: String,
      index: true
    },
    transplantType: {
      type: String,
      required: true,
      enum: ['kidney', 'liver', 'heart', 'lung', 'pancreas', 'other']
    },
    zkpProof: {
      commitment: {
        type: Schema.Types.Mixed,
        required: true
      },
      response: {
        type: Schema.Types.Mixed,
        required: true
      },
      challenge: {
        type: String,
        required: true
      },
      publicInputs: {
        criteriaType: { type: String, required: true },
        eligibilityStatus: {
          type: String,
          enum: ['MEETS_ALL_CRITERIA', 'PARTIAL', 'REQUIRES_REVIEW'],
          required: true
        },
        timestamp: { type: Number, required: true },
        expiresAt: { type: Number, required: true },
        patientCommitment: { type: String, required: true }
      }
    },
    rangeProofs: {
      type: Schema.Types.Mixed
    },
    medicalRecordProofs: {
      blockchainHashes: [{ type: String }],
      clearanceProofs: [{ type: String }],
      signatureChainValid: { type: Boolean, default: true }
    },
    ehrBlockchainHash: {
      type: String,
      required: true
    },
    ehrContractAddress: {
      type: String
    },
    patientSignature: {
      type: String,
      required: true
    },
    verifications: [{
      verifiedBy: { type: String, required: true },
      verifiedAt: { type: Date, default: Date.now },
      verificationResult: {
        type: String,
        enum: ['VERIFIED', 'REJECTED', 'NEEDS_MORE_INFO'],
        required: true
      },
      verifierSignature: String,
      remarks: String
    }],
    additionalProofs: [{
      parameterName: { type: String, required: true },
      proof: {
        commitment: Schema.Types.Mixed,
        response: Schema.Types.Mixed,
        challenge: String,
        rangeProof: Schema.Types.Mixed
      },
      requestedBy: { type: String, required: true },
      providedAt: { type: Date, default: Date.now }
    }],
    status: {
      type: String,
      enum: ['pending', 'verified', 'rejected', 'expired', 'additional_info_required'],
      default: 'pending',
      index: true
    },
    crossHospitalVerification: {
      requestedFrom: [{ type: String }],
      responses: [{
        hospitalId: { type: String, required: true },
        verified: { type: Boolean, required: true },
        timestamp: { type: Date, default: Date.now },
        signature: { type: String, required: true }
      }]
    },
    expiresAt: {
      type: Date,
      required: true,
      index: false
    },
    lastVerified: {
      type: Date
    }
  },
  {
    timestamps: true
  }
);

// Indexes for efficient querying
TransplantEligibilitySchema.index({ patientCommitment: 1, status: 1 });
TransplantEligibilitySchema.index({ transplantType: 1, status: 1 });
TransplantEligibilitySchema.index({ 'verifications.verifiedBy': 1 });

// Automatically expire old proofs
TransplantEligibilitySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Methods
TransplantEligibilitySchema.methods.isExpired = function(): boolean {
  return this.expiresAt < new Date() || this.zkpProof.publicInputs.expiresAt < Date.now();
};

TransplantEligibilitySchema.methods.addVerification = async function(verification: {
  verifiedBy: string;
  verificationResult: 'VERIFIED' | 'REJECTED' | 'NEEDS_MORE_INFO';
  verifierSignature?: string;
  remarks?: string;
}) {
  this.verifications.push({
    ...verification,
    verifiedAt: new Date()
  });
  
  // Update status based on verification
  if (verification.verificationResult === 'VERIFIED') {
    this.status = 'verified';
    this.lastVerified = new Date();
  } else if (verification.verificationResult === 'REJECTED') {
    this.status = 'rejected';
  } else if (verification.verificationResult === 'NEEDS_MORE_INFO') {
    this.status = 'additional_info_required';
  }
  
  await this.save();
};

TransplantEligibilitySchema.methods.addAdditionalProof = async function(additionalProof: {
  parameterName: string;
  proof: any;
  requestedBy: string;
}) {
  this.additionalProofs.push({
    ...additionalProof,
    providedAt: new Date()
  });
  
  // Change status back to pending for re-verification
  this.status = 'pending';
  
  await this.save();
};

TransplantEligibilitySchema.methods.verifyProof = function(): boolean {
  // Basic verification - in production, use full ZKP verification
  return (
    this.zkpProof.commitment &&
    this.zkpProof.response &&
    this.zkpProof.challenge &&
    this.medicalRecordProofs.signatureChainValid &&
    !this.isExpired()
  );
};

// Static methods
TransplantEligibilitySchema.statics.findByDoctor = function(doctorId: string) {
  return this.find({
    'verifications.verifiedBy': doctorId
  }).sort({ createdAt: -1 });
};

TransplantEligibilitySchema.statics.findPendingVerifications = function(filters?: {
  transplantType?: string;
  hospitalId?: string;
}) {
  const query: any = {
    status: { $in: ['pending', 'additional_info_required'] },
    expiresAt: { $gt: new Date() }
  };
  
  if (filters?.transplantType) {
    query.transplantType = filters.transplantType;
  }
  
  if (filters?.hospitalId) {
    query.patientHospitalId = filters.hospitalId;
  }
  
  return this.find(query).sort({ createdAt: -1 });
};

TransplantEligibilitySchema.statics.findVerifiedEligibilities = function(filters?: {
  transplantType?: string;
  patientCommitment?: string;
}) {
  const query: any = {
    status: 'verified',
    expiresAt: { $gt: new Date() }
  };
  
  if (filters?.transplantType) {
    query.transplantType = filters.transplantType;
  }
  
  if (filters?.patientCommitment) {
    query.patientCommitment = filters.patientCommitment;
  }
  
  return this.find(query).sort({ lastVerified: -1 });
};

export const TransplantEligibility = mongoose.model<ITransplantEligibility>(
  'TransplantEligibility',
  TransplantEligibilitySchema
);
