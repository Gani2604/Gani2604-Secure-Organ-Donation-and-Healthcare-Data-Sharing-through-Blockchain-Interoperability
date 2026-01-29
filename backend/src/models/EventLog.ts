import mongoose, { Document, Schema } from 'mongoose';

export interface IEventLog extends Document {
  contract: string; // DonorRegistry | OrganAllocation | EHRRegistry | MedLinkAccessControl
  event: string; // Event name
  txHash: string;
  blockNumber: number;
  logIndex: number;
  args: Record<string, any>;
  timestamp?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const EventLogSchema = new Schema<IEventLog>({
  contract: { type: String, required: true, index: true },
  event: { type: String, required: true, index: true },
  txHash: { type: String, required: true, index: true, match: /^0x[a-fA-F0-9]{64}$/ },
  blockNumber: { type: Number, required: true, index: true },
  logIndex: { type: Number, required: true },
  args: { type: Schema.Types.Mixed, required: true },
  timestamp: { type: Date }
}, {
  timestamps: true,
  toJSON: {
    transform: function(_doc: any, ret: any) {
      delete ret.__v;
      return ret;
    }
  }
});

// helpful composite index for dedupe
EventLogSchema.index({ txHash: 1, logIndex: 1 }, { unique: true });

export const EventLog = mongoose.model<IEventLog>('EventLog', EventLogSchema);
