import mongoose, { Schema, Document } from 'mongoose';

export interface IBlockchainEvent extends Document {
  eventName: string;
  contractName: string;
  contractAddress: string;
  blockNumber: number;
  transactionHash: string;
  timestamp: Date;
  decodedData: Record<string, any>;
  rawData: string;
  createdAt: Date;
  updatedAt: Date;
}

const BlockchainEventSchema: Schema = new Schema(
  {
    eventName: {
      type: String,
      required: true,
      index: true
    },
    contractName: {
      type: String,
      required: true,
      index: true
    },
    contractAddress: {
      type: String,
      required: true,
      index: true
    },
    blockNumber: {
      type: Number,
      required: true,
      index: true
    },
    transactionHash: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    timestamp: {
      type: Date,
      required: true,
      index: true
    },
    decodedData: {
      type: Schema.Types.Mixed,
      required: true
    },
    rawData: {
      type: String,
      required: true
    }
  },
  {
    timestamps: true
  }
);

// Compound index for efficient queries
BlockchainEventSchema.index({ contractName: 1, eventName: 1, timestamp: -1 });

export default mongoose.model<IBlockchainEvent>('BlockchainEvent', BlockchainEventSchema);
