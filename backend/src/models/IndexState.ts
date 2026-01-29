import mongoose, { Document, Schema } from 'mongoose';

export interface IIndexState extends Document {
  _id: string; // fixed id for the singleton state
  lastProcessedBlock: number;
  updatedAt: Date;
}

const IndexStateSchema = new Schema<IIndexState>({
  _id: { type: String, required: true },
  lastProcessedBlock: { type: Number, required: true, default: 0 }
}, {
  timestamps: { createdAt: false, updatedAt: true },
  toJSON: {
    transform: function(_doc: any, ret: any) {
      delete ret.__v;
      return ret;
    }
  }
});

export const IndexState = mongoose.model<IIndexState>('IndexState', IndexStateSchema);
