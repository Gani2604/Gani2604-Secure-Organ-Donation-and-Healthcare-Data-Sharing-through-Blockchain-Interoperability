import mongoose, { Schema, Document } from 'mongoose';

export interface IMedicalRecordProof extends Document {
  patientId: mongoose.Types.ObjectId;
  recordType: 'FULL_RECORD' | 'VITALS_ONLY' | 'MEDICATIONS_ONLY' | 'DIAGNOSES_ONLY';
  commitment: string;
  merkleRoot: string;
  encryptedData: string;
  proof: string;
  publicInputs: Record<string, any>;
  metadata: {
    description: string;
    createdAt: Date;
    validUntil: Date;
    recordType: string;
    fieldsIncluded: string[];
  };
  status: 'CREATED' | 'SHARED' | 'VERIFIED' | 'REVOKED' | 'EXPIRED';
  sharedWith?: Array<{
    doctorId: mongoose.Types.ObjectId;
    sharedAt: Date;
    status?: string;
    acknowledgedAt?: Date;
  }>;
  verifications: Array<{
    verifiedBy: mongoose.Types.ObjectId;
    verifiedAt: Date;
    result: boolean;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const MedicalRecordProofSchema: Schema = new Schema(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    recordType: {
      type: String,
      enum: ['FULL_RECORD', 'VITALS_ONLY', 'MEDICATIONS_ONLY', 'DIAGNOSES_ONLY'],
      required: true
    },
    commitment: {
      type: String,
      required: true
    },
    merkleRoot: {
      type: String,
      required: true
    },
    encryptedData: {
      type: String,
      required: true
    },
    proof: {
      type: String,
      required: true
    },
    publicInputs: {
      type: Schema.Types.Mixed,
      required: true
    },
    metadata: {
      description: String,
      createdAt: Date,
      validUntil: Date,
      recordType: String,
      fieldsIncluded: [String]
    },
    status: {
      type: String,
      enum: ['CREATED', 'SHARED', 'VERIFIED', 'REVOKED', 'EXPIRED'],
      default: 'CREATED'
    },
    sharedWith: [{
      doctorId: { type: Schema.Types.ObjectId, ref: 'User' },
      sharedAt: Date,
      status: String,
      acknowledgedAt: Date
    }],
    verifications: [{
      verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      verifiedAt: Date,
      result: Boolean
    }]
  },
  {
    timestamps: true
  }
);

export default mongoose.model<IMedicalRecordProof>('MedicalRecordProof', MedicalRecordProofSchema);
