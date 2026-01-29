import mongoose, { Document, Schema } from 'mongoose';

export interface IDataExchange extends Document {
  exchangeId: string;
  hospitalId: string;
  type: 'FHIR' | 'HL7' | 'API' | 'Manual';
  direction: 'inbound' | 'outbound';
  resourceType: 'Patient' | 'Organ' | 'Donation' | 'Transplant' | 'Test Result' | 'Other';
  payload: any;
  status: 'pending' | 'success' | 'failed' | 'partial';
  errorMessage?: string;
  metadata: {
    sourceSystem?: string;
    targetSystem?: string;
    messageId?: string;
    correlationId?: string;
  };
  size: number; // in bytes
  duration: number; // in milliseconds
  initiatedBy: {
    userId?: string;
    system?: string;
  };
  createdAt: Date;
  completedAt?: Date;
}

const DataExchangeSchema: Schema = new Schema({
  exchangeId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  hospitalId: {
    type: String,
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: ['FHIR', 'HL7', 'API', 'Manual'],
    required: true
  },
  direction: {
    type: String,
    enum: ['inbound', 'outbound'],
    required: true
  },
  resourceType: {
    type: String,
    enum: ['Patient', 'Organ', 'Donation', 'Transplant', 'Test Result', 'Other'],
    required: true
  },
  payload: {
    type: Schema.Types.Mixed,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'success', 'failed', 'partial'],
    default: 'pending',
    index: true
  },
  errorMessage: { type: String },
  metadata: {
    sourceSystem: { type: String },
    targetSystem: { type: String },
    messageId: { type: String },
    correlationId: { type: String }
  },
  size: { type: Number, required: true },
  duration: { type: Number, default: 0 },
  initiatedBy: {
    userId: { type: String },
    system: { type: String }
  },
  createdAt: { type: Date, default: Date.now },
  completedAt: { type: Date }
});

// Indexes for efficient queries
DataExchangeSchema.index({ hospitalId: 1, status: 1 });
DataExchangeSchema.index({ type: 1, direction: 1 });
DataExchangeSchema.index({ createdAt: -1 });

export default mongoose.model<IDataExchange>('DataExchange', DataExchangeSchema);
