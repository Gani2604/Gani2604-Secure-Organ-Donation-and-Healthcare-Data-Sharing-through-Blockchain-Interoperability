import mongoose, { Document, Schema } from 'mongoose';

/**
 * AuditLog Model
 * Tracks all administrative actions for compliance and security
 */

export interface IAuditLog extends Document {
  logId: string;
  user: {
    userId: string;
    walletAddress: string;
    email?: string;
    role: string;
  };
  action: string; // CREATE, UPDATE, DELETE, VIEW, PAUSE, UNPAUSE, SEND, etc.
  resource: string; // Contract, Notification, User, Config, etc.
  resourceId?: string; // ID of affected resource
  details: {
    description: string;
    changes?: any; // Before/after values
    metadata?: any; // Additional context
  };
  ipAddress?: string;
  userAgent?: string;
  status: 'success' | 'failure';
  errorMessage?: string;
  timestamp: Date;
}

const AuditLogSchema = new Schema<IAuditLog>({
  logId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  user: {
    userId: { type: String, required: true },
    walletAddress: { type: String, required: true },
    email: { type: String },
    role: { type: String, required: true }
  },
  action: {
    type: String,
    required: true,
    enum: [
      'CREATE', 'UPDATE', 'DELETE', 'VIEW',
      'PAUSE', 'UNPAUSE', 'CALL_FUNCTION',
      'SEND_NOTIFICATION', 'EXPORT_DATA',
      'UPDATE_CONFIG', 'TEST_CONNECTION',
      'LOGIN', 'LOGOUT', 'ACCESS_DENIED'
    ],
    index: true
  },
  resource: {
    type: String,
    required: true,
    enum: [
      'Contract', 'Notification', 'User', 'Config',
      'AuditLog', 'Dashboard', 'EHR', 'Donor',
      'OrganRequest', 'System'
    ],
    index: true
  },
  resourceId: {
    type: String,
    index: true
  },
  details: {
    description: { type: String, required: true },
    changes: { type: Schema.Types.Mixed },
    metadata: { type: Schema.Types.Mixed }
  },
  ipAddress: {
    type: String
  },
  userAgent: {
    type: String
  },
  status: {
    type: String,
    enum: ['success', 'failure'],
    default: 'success',
    index: true
  },
  errorMessage: {
    type: String
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
AuditLogSchema.index({ 'user.userId': 1, timestamp: -1 });
AuditLogSchema.index({ action: 1, timestamp: -1 });
AuditLogSchema.index({ resource: 1, timestamp: -1 });
AuditLogSchema.index({ timestamp: -1 });

// TTL index - automatically delete logs older than 1 year (optional)
// AuditLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 31536000 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
