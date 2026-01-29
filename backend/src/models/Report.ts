import mongoose, { Document, Schema } from 'mongoose';

export interface IReport extends Document {
  reportId: string;
  type: 'organ-status' | 'hospital-performance' | 'user-activity' | 'blockchain-transactions' | 'audit-summary' | 'system-health';
  title: string;
  description?: string;
  filters: {
    dateRange?: {
      startDate: Date;
      endDate: Date;
    };
    hospitalId?: string;
    userId?: string;
    status?: string;
    customFilters?: any;
  };
  format: 'pdf' | 'excel' | 'csv';
  status: 'generating' | 'completed' | 'failed';
  fileUrl?: string;
  fileSize?: number;
  generatedBy: {
    userId: string;
    userName: string;
  };
  metadata: {
    totalRecords?: number;
    generationDuration?: number;
    errorMessage?: string;
  };
  expiresAt?: Date;
  createdAt: Date;
}

const ReportSchema: Schema = new Schema({
  reportId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  type: {
    type: String,
    enum: ['organ-status', 'hospital-performance', 'user-activity', 'blockchain-transactions', 'audit-summary', 'system-health'],
    required: true
  },
  title: {
    type: String,
    required: true
  },
  description: { type: String },
  filters: {
    dateRange: {
      startDate: { type: Date },
      endDate: { type: Date }
    },
    hospitalId: { type: String },
    userId: { type: String },
    status: { type: String },
    customFilters: { type: Schema.Types.Mixed }
  },
  format: {
    type: String,
    enum: ['pdf', 'excel', 'csv'],
    required: true
  },
  status: {
    type: String,
    enum: ['generating', 'completed', 'failed'],
    default: 'generating',
    index: true
  },
  fileUrl: { type: String },
  fileSize: { type: Number },
  generatedBy: {
    userId: { type: String, required: true },
    userName: { type: String, required: true }
  },
  metadata: {
    totalRecords: { type: Number },
    generationDuration: { type: Number },
    errorMessage: { type: String }
  },
  expiresAt: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

// Indexes for efficient queries
ReportSchema.index({ type: 1, status: 1 });
ReportSchema.index({ 'generatedBy.userId': 1 });
ReportSchema.index({ createdAt: -1 });
ReportSchema.index({ expiresAt: 1 });

export default mongoose.model<IReport>('Report', ReportSchema);
