import mongoose, { Document, Schema } from 'mongoose';

export interface IOrganAllocation extends Document {
  allocationId: string;
  requestId?: string; // Link to OrganRequest
  donorPledgeId?: string; // Link to DonorPledge
  patientAddress: string;
  patientName?: string;
  patientAge?: number;
  donorAddress: string;
  donorName?: string;
  organType: string;
  bloodType?: string;
  hospitalId?: string;
  hospitalName?: string;
  urgencyLevel: 'critical' | 'urgent' | 'high' | 'medium' | 'low';
  compatibilityScore: number;
  bloodTypeMatch?: 'perfect' | 'compatible' | 'incompatible';
  suggestedBy?: string; // Doctor wallet address who suggested this match
  suggestedByName?: string; // Doctor name
  suggestionDate?: Date;
  doctorRemarks?: string; // Doctor's recommendation remarks
  adminRemarks?: string; // Admin's approval/rejection remarks
  rejectionReason?: string;
  status: 'pending' | 'approved' | 'rejected' | 'in-transit' | 'completed' | 'cancelled';
  allocatedAt: Date;
  approvedAt?: Date;
  approvedBy?: string; // Admin wallet address
  rejectedAt?: Date;
  rejectedBy?: string; // Admin wallet address
  scheduledSurgeryDate?: Date;
  completedAt?: Date;
  cancelledAt?: Date;
  cancellationReason?: string;
  doctorAddress?: string;
  doctorName?: string;
  notes?: string;
  txHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const OrganAllocationSchema = new Schema<IOrganAllocation>(
  {
    allocationId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    requestId: {
      type: String,
      index: true
    },
    donorPledgeId: {
      type: String,
      index: true
    },
    patientAddress: {
      type: String,
      required: true,
      lowercase: true,
      index: true
    },
    patientName: String,
    patientAge: Number,
    donorAddress: {
      type: String,
      required: true,
      lowercase: true,
      index: true
    },
    donorName: String,
    organType: {
      type: String,
      required: true,
      enum: ['heart', 'liver', 'kidney', 'lung', 'pancreas', 'intestine', 'cornea'],
      index: true
    },
    bloodType: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
    },
    hospitalId: String,
    hospitalName: String,
    urgencyLevel: {
      type: String,
      required: true,
      enum: ['critical', 'urgent', 'high', 'medium', 'low'],
      default: 'medium',
      index: true
    },
    compatibilityScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },
    bloodTypeMatch: {
      type: String,
      enum: ['perfect', 'compatible', 'incompatible'],
      default: 'compatible'
    },
    suggestedBy: {
      type: String,
      lowercase: true,
      index: true
    },
    suggestedByName: String,
    suggestionDate: Date,
    doctorRemarks: String,
    adminRemarks: String,
    rejectionReason: String,
    status: {
      type: String,
      required: true,
      enum: ['pending', 'approved', 'rejected', 'in-transit', 'completed', 'cancelled'],
      default: 'pending',
      index: true
    },
    allocatedAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true
    },
    approvedAt: Date,
    approvedBy: {
      type: String,
      lowercase: true
    },
    rejectedAt: Date,
    rejectedBy: {
      type: String,
      lowercase: true
    },
    scheduledSurgeryDate: Date,
    completedAt: Date,
    cancelledAt: Date,
    cancellationReason: String,
    doctorAddress: {
      type: String,
      lowercase: true,
      index: true
    },
    doctorName: String,
    notes: String,
    txHash: String
  },
  {
    timestamps: true
  }
);

// Indexes for efficient queries
OrganAllocationSchema.index({ patientAddress: 1, allocatedAt: -1 });
OrganAllocationSchema.index({ donorAddress: 1, allocatedAt: -1 });
OrganAllocationSchema.index({ doctorAddress: 1, allocatedAt: -1 });
OrganAllocationSchema.index({ status: 1, urgencyLevel: -1, allocatedAt: -1 });
OrganAllocationSchema.index({ organType: 1, status: 1 });

export const OrganAllocation = mongoose.model<IOrganAllocation>('OrganAllocation', OrganAllocationSchema);
