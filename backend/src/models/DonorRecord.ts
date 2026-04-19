import mongoose, { Schema, Document } from 'mongoose';

export interface IDonorRecord extends Document {
  hospitalId: string; // Hospital A managing this donor
  donorId: string; // Internal hospital donor ID (never shared externally)
  
  // Encrypted sensitive data (NEVER shared)
  encryptedData: {
    donorName: string;
    donorContact: string;
    medicalHistory: string;
    geneticData?: string;
    familyHistory?: string;
  };
  
  // Medical data for internal use (NEVER shared directly)
  medicalInfo: {
    bloodGroup: string;
    tissueType: string;
    organType: string; // KIDNEY, LIVER, HEART, LUNGS, PANCREAS, INTESTINE
    organFunctionScore: number; // 0-100
    infectionTestResults: {
      hiv: boolean;
      hepatitisB: boolean;
      hepatitisC: boolean;
    };
    recentLabResults: any;
  };
  
  // Public metadata (CAN be shared via blockchain)
  publicMetadata: {
    organType: string;
    bloodGroupCompatible: boolean;
    eligibilityScore: number; // 0-100
    availabilityTimestamp: Date;
    hospitalId: string;
  };
  
  // ZKP proof data
  zkpProof: {
    commitment: string; // Hash of eligibility
    proof: string; // Zero-knowledge proof
    proofId: string;
    generatedAt: Date;
  };
  
  // Consent and legal
  legalConsent: {
    consentGiven: boolean;
    consentDate: string;
    witnessName: string;
    documentHash: string;
  };
  consentTimestamp?: Date;
  
  status: 'AVAILABLE' | 'ALLOCATED' | 'EXPIRED' | 'WITHDRAWN';
  createdAt: Date;
  updatedAt: Date;
}

const DonorRecordSchema: Schema = new Schema({
  hospitalId: { 
    type: String, 
    required: true,
    index: true
  },
  donorId: { 
    type: String, 
    required: true 
  },
  encryptedData: {
    donorName: String,
    donorContact: String,
    medicalHistory: String,
    geneticData: String,
    familyHistory: String
  },
  medicalInfo: {
    bloodGroup: { type: String, required: true },
    tissueType: { type: String, required: true },
    organType: { type: String, required: true },
    organFunctionScore: { type: Number, required: true },
    infectionTestResults: {
      hiv: { type: Boolean, required: true },
      hepatitisB: { type: Boolean, required: true },
      hepatitisC: { type: Boolean, required: true }
    },
    recentLabResults: Schema.Types.Mixed
  },
  publicMetadata: {
    organType: String,
    bloodGroupCompatible: Boolean,
    eligibilityScore: Number,
    availabilityTimestamp: Date,
    hospitalId: String
  },
  zkpProof: {
    commitment: String,
    proof: String,
    proofId: { type: String, unique: true },
    generatedAt: Date
  },
  legalConsent: {
    consentGiven: { type: Boolean, required: true },
    consentDate: { type: String, required: true },
    witnessName: { type: String, required: true },
    documentHash: { type: String, required: true }
  },
  consentTimestamp: Date,
  status: { 
    type: String, 
    enum: ['AVAILABLE', 'ALLOCATED', 'EXPIRED', 'WITHDRAWN'],
    default: 'AVAILABLE'
  }
}, { timestamps: true });

export default mongoose.model<IDonorRecord>('DonorRecord', DonorRecordSchema);
