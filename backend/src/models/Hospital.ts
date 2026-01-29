import mongoose, { Document, Schema } from 'mongoose';

export interface IHospital extends Document {
  hospitalId: string;
  name: string;
  location: {
    address: string;
    city: string;
    state: string;
    country: string;
    zipCode: string;
  };
  contactInfo: {
    email: string;
    phone: string;
    emergencyContact: string;
  };
  fhirEndpoint?: string;
  hl7Endpoint?: string;
  credentials: {
    apiKey?: string;
    clientId?: string;
    clientSecret?: string;
  };
  status: 'active' | 'inactive' | 'pending';
  connectionStatus: 'connected' | 'disconnected' | 'error';
  lastConnectionTest?: Date;
  capabilities: string[];
  dataSharing: {
    enabled: boolean;
    permissions: string[];
    lastSyncedAt?: Date;
  };
  statistics: {
    totalExchanges: number;
    successfulExchanges: number;
    failedExchanges: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const HospitalSchema: Schema = new Schema({
  hospitalId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  name: {
    type: String,
    required: true
  },
  location: {
    address: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    country: { type: String, required: true },
    zipCode: { type: String, required: true }
  },
  contactInfo: {
    email: { type: String, required: true },
    phone: { type: String, required: true },
    emergencyContact: { type: String, required: true }
  },
  fhirEndpoint: { type: String },
  hl7Endpoint: { type: String },
  credentials: {
    apiKey: { type: String },
    clientId: { type: String },
    clientSecret: { type: String }
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'pending'],
    default: 'pending'
  },
  connectionStatus: {
    type: String,
    enum: ['connected', 'disconnected', 'error'],
    default: 'disconnected'
  },
  lastConnectionTest: { type: Date },
  capabilities: [{ type: String }],
  dataSharing: {
    enabled: { type: Boolean, default: false },
    permissions: [{ type: String }],
    lastSyncedAt: { type: Date }
  },
  statistics: {
    totalExchanges: { type: Number, default: 0 },
    successfulExchanges: { type: Number, default: 0 },
    failedExchanges: { type: Number, default: 0 }
  }
}, {
  timestamps: true
});

// Index for efficient queries
HospitalSchema.index({ status: 1 });
HospitalSchema.index({ connectionStatus: 1 });
HospitalSchema.index({ 'location.city': 1 });

export default mongoose.model<IHospital>('Hospital', HospitalSchema);
