import mongoose, { Document, Schema } from 'mongoose';

/**
 * Notification Types
 */
export enum NotificationType {
  ORGAN_MATCH = 'ORGAN_MATCH',
  REQUEST_STATUS = 'REQUEST_STATUS',
  CONSENT_GRANTED = 'CONSENT_GRANTED',
  CONSENT_REVOKED = 'CONSENT_REVOKED',
  EHR_ACCESS = 'EHR_ACCESS',
  DONOR_PLEDGE = 'DONOR_PLEDGE',
  SYSTEM_ANNOUNCEMENT = 'SYSTEM_ANNOUNCEMENT',
  REMINDER = 'REMINDER'
}

/**
 * Notification Priority
 */
export enum NotificationPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT'
}

/**
 * Notification Interface
 */
export interface INotification extends Document {
  recipientAddress: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  message: string;
  data?: any; // Additional contextual data
  read: boolean;
  actionUrl?: string; // Optional link to related page
  actionLabel?: string; // Label for action button
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Notification Schema
 */
const NotificationSchema = new Schema<INotification>({
  recipientAddress: {
    type: String,
    required: true,
    lowercase: true,
    match: /^0x[a-fA-F0-9]{40}$/,
    index: true
  },
  
  type: {
    type: String,
    enum: Object.values(NotificationType),
    required: true,
    index: true
  },
  
  priority: {
    type: String,
    enum: Object.values(NotificationPriority),
    default: NotificationPriority.MEDIUM,
    index: true
  },
  
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000
  },
  
  data: {
    type: Schema.Types.Mixed,
    default: {}
  },
  
  read: {
    type: Boolean,
    default: false,
    index: true
  },
  
  actionUrl: {
    type: String,
    trim: true
  },
  
  actionLabel: {
    type: String,
    trim: true,
    maxlength: 50
  },
  
  expiresAt: {
    type: Date,
    index: false
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc: any, ret: any) {
      if (ret && typeof ret === 'object' && '__v' in ret) {
        delete (ret as any).__v;
      }
      return ret;
    }
  }
});

// Compound indexes for efficient queries
NotificationSchema.index({ recipientAddress: 1, read: 1, createdAt: -1 });
NotificationSchema.index({ recipientAddress: 1, type: 1 });
NotificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index

// Static methods
NotificationSchema.statics.findByRecipient = function(
  recipientAddress: string, 
  unreadOnly: boolean = false
) {
  const query: any = { recipientAddress: recipientAddress.toLowerCase() };
  if (unreadOnly) {
    query.read = false;
  }
  return this.find(query).sort({ createdAt: -1 });
};

NotificationSchema.statics.markAsRead = async function(notificationId: string) {
  return this.findByIdAndUpdate(
    notificationId,
    { read: true },
    { new: true }
  );
};

NotificationSchema.statics.markAllAsRead = async function(recipientAddress: string) {
  return this.updateMany(
    { recipientAddress: recipientAddress.toLowerCase(), read: false },
    { read: true }
  );
};

NotificationSchema.statics.deleteOldNotifications = async function(daysOld: number = 30) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysOld);
  
  return this.deleteMany({
    createdAt: { $lt: cutoffDate },
    read: true
  });
};

export const Notification = mongoose.model<INotification>('Notification', NotificationSchema);
