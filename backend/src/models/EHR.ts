/**
 * Electronic Health Record (EHR) Model
 * Stores patient medical records with ZKP support for privacy-preserving verification
 */

import mongoose, { Schema, Document } from 'mongoose';

export interface IEHR extends Document {
  // Patient Identity (encrypted commitment)
  patientCommitment: string; // SHA-256 hash (never reveals actual identity)
  patientWalletAddress: string; // For blockchain verification
  patientHospitalId: string;
  
  // Encrypted Personal Information (AES-256-GCM)
  encryptedIdentity: {
    name: string; // Encrypted
    dob: string; // Encrypted
    nationalId: string; // Encrypted
    contact: string; // Encrypted
    encryptionKey: string; // Key ID (actual key stored securely)
  };
  
  // Medical Records
  medicalRecords: {
    // Lab Tests
    labTests: Array<{
      testType: string; // e.g., 'KIDNEY_FUNCTION', 'BLOOD_TESTS'
      parameters: {
        [key: string]: {
          value: number | string;
          unit: string;
          encrypted: boolean;
        };
      };
      date: Date;
      laboratoryId: string;
      digitalSignature: string; // Lab signs the test
      blockchainHash: string;
    }>;
    
    // Imaging Studies
    imagingStudies: Array<{
      studyType: string; // e.g., 'KIDNEY_ULTRASOUND', 'CT_SCAN'
      findings: string; // Encrypted findings
      dicomHash: string; // DICOM image hash on blockchain
      radiologistId: string;
      radiologistSignature: string;
      date: Date;
      blockchainHash: string;
    }>;
    
    // Medical Clearances
    clearances: Array<{
      clearanceType: string; // e.g., 'CARDIOVASCULAR', 'INFECTIOUS_DISEASE'
      status: 'CLEARED' | 'NOT_CLEARED' | 'PENDING';
      details?: string; // Encrypted details
      physicianId: string;
      digitalSignature: string;
      date: Date;
      expiresAt: Date;
      blockchainHash: string;
    }>;
    
    // Diagnoses
    diagnoses: Array<{
      condition: string;
      icd10Code: string;
      severity: 'MILD' | 'MODERATE' | 'SEVERE' | 'CRITICAL';
      diagnosedDate: Date;
      diagnosedBy: string;
      digitalSignature: string;
    }>;
    
    // Medications
    medications: Array<{
      name: string;
      dosage: string;
      frequency: string;
      prescribedBy: string;
      prescribedDate: Date;
      activeStatus: boolean;
    }>;
  };
  
  // Transplant-specific data (for eligibility verification)
  transplantData?: {
    transplantType: 'kidney' | 'liver' | 'heart' | 'lung' | 'pancreas';
    eligibilityCriteria: {
      criterionName: string;
      criterionMet: boolean;
      commitment: string; // ZKP commitment for value
      
      lastChecked: Date;
    }[];
    waitlistStatus?: {
      onWaitlist: boolean;
      waitlistPosition?: number;
      waitlistDate?: Date;
      urgencyLevel: number; // 1-5
    };
  };
  
  // Blockchain References
  blockchainRecords: {
    ehrHash: string; // Hash of entire EHR
    smartContractAddress: string;
    transactionHashes: string[];
    lastBlockchainUpdate: Date;
  };
  
  // Access Control and Audit Trail
  accessControl: {
    owner: string; // Patient wallet address
    authorizedViewers: Array<{
      viewerId: string; // Doctor/Hospital ID
      viewerType: 'DOCTOR' | 'HOSPITAL' | 'LAB';
      permissions: string[]; // e.g., ['READ_LABS', 'READ_IMAGING']
      grantedAt: Date;
      expiresAt?: Date;
      zkpOnly: boolean; // If true, can only verify via ZKP, not see raw data
    }>;
    accessLog: Array<{
      accessedBy: string;
      accessType: 'READ' | 'WRITE' | 'ZKP_VERIFY' | 'EXPORT';
      timestamp: Date;
      ipAddress?: string;
      dataAccessed: string[];
    }>;
  };
  
  // ZKP Proofs Generated from this EHR
  zkpProofs: Array<{
    proofId: string;
    proofType: string;
    generatedFor: string; // Doctor/Hospital ID
    generatedAt: Date;
    expiresAt: Date;
    status: 'active' | 'expired' | 'revoked';
  }>;
  
  // FHIR/HL7 Interoperability
  interoperability: {
    fhirVersion: string;
    hl7Version: string;
    fhirResourceId?: string;
    lastSync?: Date;
    externalSystems: Array<{
      systemName: string;
      systemId: string;
      lastSync: Date;
    }>;
  };
  
  // Status and Metadata
  status: 'active' | 'archived' | 'locked';
  createdAt: Date;
  updatedAt: Date;
  lastVerified?: Date;
}

const EHRSchema = new Schema<IEHR>(
  {
    patientCommitment: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    patientWalletAddress: {
      type: String,
      required: true,
      index: true
    },
    patientHospitalId: {
      type: String,
      required: true,
      index: true
    },
    encryptedIdentity: {
      name: { type: String, required: true },
      dob: { type: String, required: true },
      nationalId: { type: String, required: true },
      contact: { type: String, required: true },
      encryptionKey: { type: String, required: true }
    },
    medicalRecords: {
      labTests: [{
        testType: { type: String, required: true },
        parameters: Schema.Types.Mixed,
        date: { type: Date, required: true },
        laboratoryId: { type: String, required: true },
        digitalSignature: { type: String, required: true },
        blockchainHash: { type: String, required: true }
      }],
      imagingStudies: [{
        studyType: { type: String, required: true },
        findings: { type: String },
        dicomHash: { type: String },
        radiologistId: { type: String, required: true },
        radiologistSignature: { type: String, required: true },
        date: { type: Date, required: true },
        blockchainHash: { type: String, required: true }
      }],
      clearances: [{
        clearanceType: { type: String, required: true },
        status: {
          type: String,
          enum: ['CLEARED', 'NOT_CLEARED', 'PENDING'],
          required: true
        },
        details: String,
        physicianId: { type: String, required: true },
        digitalSignature: { type: String, required: true },
        date: { type: Date, required: true },
        expiresAt: { type: Date, required: true },
        blockchainHash: { type: String, required: true }
      }],
      diagnoses: [{
        condition: { type: String, required: true },
        icd10Code: { type: String },
        severity: {
          type: String,
          enum: ['MILD', 'MODERATE', 'SEVERE', 'CRITICAL']
        },
        diagnosedDate: { type: Date, required: true },
        diagnosedBy: { type: String, required: true },
        digitalSignature: { type: String, required: true }
      }],
      medications: [{
        name: { type: String, required: true },
        dosage: { type: String, required: true },
        frequency: { type: String, required: true },
        prescribedBy: { type: String, required: true },
        prescribedDate: { type: Date, required: true },
        activeStatus: { type: Boolean, default: true }
      }]
    },
    transplantData: {
      transplantType: {
        type: String,
        enum: ['kidney', 'liver', 'heart', 'lung', 'pancreas']
      },
      eligibilityCriteria: [{
        criterionName: { type: String, required: true },
        criterionMet: { type: Boolean, required: true },
        commitment: { type: String, required: true },
        lastChecked: { type: Date, required: true }
      }],
      waitlistStatus: {
        onWaitlist: { type: Boolean, default: false },
        waitlistPosition: Number,
        waitlistDate: Date,
        urgencyLevel: { type: Number, min: 1, max: 5 }
      }
    },
    blockchainRecords: {
      ehrHash: { type: String, required: true },
      smartContractAddress: { type: String, required: true },
      transactionHashes: [{ type: String }],
      lastBlockchainUpdate: { type: Date, required: true }
    },
    accessControl: {
      owner: { type: String, required: true },
      authorizedViewers: [{
        viewerId: { type: String, required: true },
        viewerType: {
          type: String,
          enum: ['DOCTOR', 'HOSPITAL', 'LAB'],
          required: true
        },
        permissions: [{ type: String }],
        grantedAt: { type: Date, default: Date.now },
        expiresAt: Date,
        zkpOnly: { type: Boolean, default: false }
      }],
      accessLog: [{
        accessedBy: { type: String, required: true },
        accessType: {
          type: String,
          enum: ['READ', 'WRITE', 'ZKP_VERIFY', 'EXPORT'],
          required: true
        },
        timestamp: { type: Date, default: Date.now },
        ipAddress: String,
        dataAccessed: [{ type: String }]
      }]
    },
    zkpProofs: [{
      proofId: { type: String, required: true },
      proofType: { type: String, required: true },
      generatedFor: { type: String, required: true },
      generatedAt: { type: Date, default: Date.now },
      expiresAt: { type: Date, required: true },
      status: {
        type: String,
        enum: ['active', 'expired', 'revoked'],
        default: 'active'
      }
    }],
    interoperability: {
      fhirVersion: { type: String, default: 'R4' },
      hl7Version: { type: String, default: '2.8.2' },
      fhirResourceId: String,
      lastSync: Date,
      externalSystems: [{
        systemName: { type: String, required: true },
        systemId: { type: String, required: true },
        lastSync: { type: Date, required: true }
      }]
    },
    status: {
      type: String,
      enum: ['active', 'archived', 'locked'],
      default: 'active',
      index: true
    },
    lastVerified: Date
  },
  {
    timestamps: true
  }
);

// Indexes
EHRSchema.index({ patientWalletAddress: 1, status: 1 });
EHRSchema.index({ patientHospitalId: 1, status: 1 });
EHRSchema.index({ 'transplantData.transplantType': 1 });
EHRSchema.index({ 'accessControl.authorizedViewers.viewerId': 1 });

// Methods
EHRSchema.methods.logAccess = async function(accessLog: {
  accessedBy: string;
  accessType: 'READ' | 'WRITE' | 'ZKP_VERIFY' | 'EXPORT';
  dataAccessed: string[];
  ipAddress?: string;
}) {
  this.accessControl.accessLog.push({
    ...accessLog,
    timestamp: new Date()
  });
  await this.save();
};

EHRSchema.methods.grantAccess = async function(viewer: {
  viewerId: string;
  viewerType: 'DOCTOR' | 'HOSPITAL' | 'LAB';
  permissions: string[];
  expiresAt?: Date;
  zkpOnly?: boolean;
}) {
  // Check if viewer already has access
  const existingIndex = this.accessControl.authorizedViewers.findIndex(
    (v: any) => v.viewerId === viewer.viewerId
  );
  
  if (existingIndex >= 0) {
    // Update existing access
    this.accessControl.authorizedViewers[existingIndex] = {
      ...viewer,
      grantedAt: new Date()
    };
  } else {
    // Grant new access
    this.accessControl.authorizedViewers.push({
      ...viewer,
      grantedAt: new Date()
    });
  }
  
  await this.save();
};

EHRSchema.methods.revokeAccess = async function(viewerId: string) {
  this.accessControl.authorizedViewers = this.accessControl.authorizedViewers.filter(
    (v: any) => v.viewerId !== viewerId
  );
  await this.save();
};

EHRSchema.methods.addZKPProof = async function(proof: {
  proofId: string;
  proofType: string;
  generatedFor: string;
  expiresAt: Date;
}) {
  this.zkpProofs.push({
    ...proof,
    generatedAt: new Date(),
    status: 'active'
  });
  await this.save();
};

EHRSchema.methods.hasValidAccess = function(viewerId: string): boolean {
  const viewer = this.accessControl.authorizedViewers.find(
    (v: any) => v.viewerId === viewerId
  );
  
  if (!viewer) return false;
  
  // Check expiration
  if (viewer.expiresAt && viewer.expiresAt < new Date()) {
    return false;
  }
  
  return true;
};

EHRSchema.methods.updateBlockchainHash = async function(txHash: string) {
  // Recalculate EHR hash
  const ehrData = {
    patientCommitment: this.patientCommitment,
    medicalRecords: this.medicalRecords,
    transplantData: this.transplantData,
    timestamp: Date.now()
  };
  
  const crypto = require('crypto');
  this.blockchainRecords.ehrHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(ehrData))
    .digest('hex');
  
  this.blockchainRecords.transactionHashes.push(txHash);
  this.blockchainRecords.lastBlockchainUpdate = new Date();
  
  await this.save();
};

// Static methods
EHRSchema.statics.findByPatient = function(patientCommitment: string) {
  return this.findOne({ patientCommitment, status: 'active' });
};

EHRSchema.statics.findByWalletAddress = function(walletAddress: string) {
  return this.findOne({
    patientWalletAddress: walletAddress.toLowerCase(),
    status: 'active'
  });
};

EHRSchema.statics.findAccessibleEHRs = function(viewerId: string) {
  return this.find({
    'accessControl.authorizedViewers.viewerId': viewerId,
    status: 'active'
  });
};

export const EHR = mongoose.model<IEHR>('EHR', EHRSchema);
