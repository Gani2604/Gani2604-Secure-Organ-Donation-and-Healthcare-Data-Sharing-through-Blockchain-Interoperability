import mongoose, { Document, Schema } from 'mongoose';

export interface IScheduledReport extends Document {
  scheduleId: string;
  reportType: 'organ-status' | 'hospital-performance' | 'user-activity' | 'blockchain-transactions' | 'audit-summary' | 'system-health';
  title: string;
  description?: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  cronExpression: string;
  filters: {
    dateRange?: string; // 'last-7-days', 'last-30-days', 'last-month', etc.
    hospitalId?: string;
    userId?: string;
    status?: string;
    customFilters?: any;
  };
  format: 'pdf' | 'excel' | 'csv';
  recipients: {
    email: string;
    name?: string;
  }[];
  isActive: boolean;
  createdBy: {
    userId: string;
    userName: string;
  };
  lastRun?: Date;
  nextRun?: Date;
  statistics: {
    totalRuns: number;
    successfulRuns: number;
    failedRuns: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const ScheduledReportSchema: Schema = new Schema({
  scheduleId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  reportType: {
    type: String,
    enum: ['organ-status', 'hospital-performance', 'user-activity', 'blockchain-transactions', 'audit-summary', 'system-health'],
    required: true
  },
  title: {
    type: String,
    required: true
  },
  description: { type: String },
  frequency: {
    type: String,
    enum: ['daily', 'weekly', 'monthly'],
    required: true
  },
  cronExpression: {
    type: String,
    required: true
  },
  filters: {
    dateRange: { type: String },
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
  recipients: [{
    email: { type: String, required: true },
    name: { type: String }
  }],
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  createdBy: {
    userId: { type: String, required: true },
    userName: { type: String, required: true }
  },
  lastRun: { type: Date },
  nextRun: { type: Date },
  statistics: {
    totalRuns: { type: Number, default: 0 },
    successfulRuns: { type: Number, default: 0 },
    failedRuns: { type: Number, default: 0 }
  }
}, {
  timestamps: true
});

// Indexes for efficient queries
ScheduledReportSchema.index({ isActive: 1, nextRun: 1 });
ScheduledReportSchema.index({ 'createdBy.userId': 1 });

export default mongoose.model<IScheduledReport>('ScheduledReport', ScheduledReportSchema);
