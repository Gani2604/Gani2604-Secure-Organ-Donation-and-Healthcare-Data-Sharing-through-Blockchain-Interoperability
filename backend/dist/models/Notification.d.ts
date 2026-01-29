import mongoose, { Document } from 'mongoose';
export declare enum NotificationType {
    ORGAN_MATCH = "ORGAN_MATCH",
    REQUEST_STATUS = "REQUEST_STATUS",
    CONSENT_GRANTED = "CONSENT_GRANTED",
    CONSENT_REVOKED = "CONSENT_REVOKED",
    EHR_ACCESS = "EHR_ACCESS",
    DONOR_PLEDGE = "DONOR_PLEDGE",
    SYSTEM_ANNOUNCEMENT = "SYSTEM_ANNOUNCEMENT",
    REMINDER = "REMINDER"
}
export declare enum NotificationPriority {
    LOW = "LOW",
    MEDIUM = "MEDIUM",
    HIGH = "HIGH",
    URGENT = "URGENT"
}
export interface INotification extends Document {
    recipientAddress: string;
    type: NotificationType;
    priority: NotificationPriority;
    title: string;
    message: string;
    data?: any;
    read: boolean;
    actionUrl?: string;
    actionLabel?: string;
    expiresAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}
export declare const Notification: mongoose.Model<INotification, {}, {}, {}, mongoose.Document<unknown, {}, INotification, {}, {}> & INotification & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Notification.d.ts.map