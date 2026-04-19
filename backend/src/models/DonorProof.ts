/**
 * Donor ZKP Proof Model
 * Stores ZKP proofs for organ donors (Situation 1: Hospital-to-Hospital)
 */

import mongoose, { Schema, Document } from 'mongoose';

export interface IDonorProof extends Document {
  // Donor reference (encrypted, never fully revealed)
  donorCommitment: string; // SHA-256 hash of donor identity
  donorHospitalId: string;
  
  // Organ information (commitments)
  organType: string; // Category only (e.g., 'solid_organ')
  organTypeCommitment: string; // Actual type hidden in commitment
  bloodTypeCommitment: string; // Blood type hidden in commitment
  
  // ZKP Proof components
  zkpProof: {
    commitment: {
      C_organ: string;
      C_fitness: string;
      C_auth: string;
    };
    response: {
      s1: string;
      s2: string;
      s3: string;
    };
    challenge: string;
    publicInputs: {
      hospitalId: string;
      organCategory: string;
      compatibilityRange: string;
      expirationTime: number;
      isEmergency: boolean;
      timestamp: number;
    };
  };
  
  // Blockchain verification
  blockchainHash: string;
  blockchainTxHash?: string;
  
  // Medical record proofs
  medicalRecordProofs: {
    blockchainHashes: string[];
    clearanceProofs: string[];
    signatureChainValid: boolean;
  };
  
  // Digital signature
  hospitalSignature: string;
  
  // Status tracking
  status: 'available' | 'pending' | 'allocated' | 'expired';
  
  // Metadata
  createdAt: Date;
  expiresAt: Date;
  lastVerified?: Date;
  
  // Privacy flags
  identityRevealed: boolean;
  dataSharedWith: string[]; // Hospital IDs that have accessed partial data
}

const DonorProofSchema = new Schema<IDonorProof>(
  {
    donorCommitment: {
      type: String,
      required: true,
      index: true
    },
    donorHospitalId: {
      type: String,
      required: true,
      index: true
    },
    organType: {
      type: String,
      required: true,
      enum: ['solid_organ', 'tissue', 'cornea']
    },
    organTypeCommitment: {
      type: String,
      required: true
    },
    bloodTypeCommitment: {
      type: String,
      required: true
    },
    zkpProof: {
      commitment: {
        C_organ: { type: String, required: true },
        C_fitness: { type: String, required: true },
        C_auth: { type: String, required: true }
      },
      response: {
        s1: { type: String, required: true },
        s2: { type: String, required: true },
        s3: { type: String, required: true }
      },
      challenge: { type: String, required: true },
      publicInputs: {
        hospitalId: { type: String, required: true },
        organCategory: { type: String, required: true },
        compatibilityRange: { type: String, required: true },
        expirationTime: { type: Number, required: true },
        isEmergency: { type: Boolean, default: false },
        timestamp: { type: Number, required: true }
      }
    },
    blockchainHash: {
      type: String,
      required: true,
      unique: true
    },
    blockchainTxHash: {
      type: String
    },
    medicalRecordProofs: {
      blockchainHashes: [{ type: String }],
      clearanceProofs: [{ type: String }],
      signatureChainValid: { type: Boolean, default: true }
    },
    hospitalSignature: {
      type: String,
      required: true
    },
    status: {
      type: String,
      enum: ['available', 'pending', 'allocated', 'expired'],
      default: 'available',
      index: true
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true
    },
    lastVerified: {
      type: Date
    },
    identityRevealed: {
      type: Boolean,
      default: false
    },
    dataSharedWith: [{
      type: String
    }]
  },
  {
    timestamps: true
  }
);

// Index for efficient querying
DonorProofSchema.index({ donorHospitalId: 1, status: 1 });
DonorProofSchema.index({ expiresAt: 1, status: 1 });
DonorProofSchema.index({ 'zkpProof.publicInputs.organCategory': 1, status: 1 });

// Automatically expire proofs
DonorProofSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Methods
DonorProofSchema.methods.isExpired = function(): boolean {
  return this.expiresAt < new Date() || this.zkpProof.publicInputs.expirationTime < Date.now();
};

DonorProofSchema.methods.markAsAllocated = async function(recipientHospitalId: string) {
  this.status = 'allocated';
  this.dataSharedWith.push(recipientHospitalId);
  await this.save();
};

DonorProofSchema.methods.verifyProof = function(): boolean {
  // Basic verification - in production, use full ZKP verification
  return (
    this.zkpProof.commitment &&
    this.zkpProof.response &&
    this.zkpProof.challenge &&
    this.medicalRecordProofs.signatureChainValid
  );
};

// Static methods
DonorProofSchema.statics.findAvailableProofs = function(filters?: {
  organCategory?: string;
  isEmergency?: boolean;
  excludeHospital?: string;
}) {
  const query: any = {
    status: 'available',
    expiresAt: { $gt: new Date() }
  };
  
  if (filters?.organCategory) {
    query['zkpProof.publicInputs.organCategory'] = filters.organCategory;
  }
  
  if (filters?.isEmergency !== undefined) {
    query['zkpProof.publicInputs.isEmergency'] = filters.isEmergency;
  }
  
  if (filters?.excludeHospital) {
    query.donorHospitalId = { $ne: filters.excludeHospital };
  }
  
  return this.find(query).sort({ 'zkpProof.publicInputs.timestamp': -1 });
};

export const DonorProof = mongoose.model<IDonorProof>('DonorProof', DonorProofSchema);
