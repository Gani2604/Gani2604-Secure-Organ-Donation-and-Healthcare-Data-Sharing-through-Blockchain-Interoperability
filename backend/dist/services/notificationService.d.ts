import { NotificationType, NotificationPriority } from '../models/Notification';
export declare class NotificationService {
    static createNotification(params: {
        recipientAddress: string;
        type: NotificationType;
        priority?: NotificationPriority;
        title: string;
        message: string;
        data?: any;
        actionUrl?: string;
        actionLabel?: string;
        expiresAt?: Date;
    }): Promise<import("mongoose").Document<unknown, {}, import("../models/Notification").INotification, {}, {}> & import("../models/Notification").INotification & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    static notifyOrganMatch(params: {
        recipientAddress: string;
        donorId: string;
        organType: string;
        matchScore?: number;
    }): Promise<import("mongoose").Document<unknown, {}, import("../models/Notification").INotification, {}, {}> & import("../models/Notification").INotification & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    static notifyRequestStatus(params: {
        recipientAddress: string;
        requestId: string;
        status: string;
        organType: string;
    }): Promise<import("mongoose").Document<unknown, {}, import("../models/Notification").INotification, {}, {}> & import("../models/Notification").INotification & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    static notifyConsentGranted(params: {
        recipientAddress: string;
        grantedBy: string;
        recordId: string;
        expiresAt?: Date;
    }): Promise<import("mongoose").Document<unknown, {}, import("../models/Notification").INotification, {}, {}> & import("../models/Notification").INotification & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    static notifyConsentRevoked(params: {
        recipientAddress: string;
        revokedBy: string;
        recordId: string;
    }): Promise<import("mongoose").Document<unknown, {}, import("../models/Notification").INotification, {}, {}> & import("../models/Notification").INotification & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    static notifyEHRAccess(params: {
        recipientAddress: string;
        accessedBy: string;
        recordId: string;
        timestamp: Date;
    }): Promise<import("mongoose").Document<unknown, {}, import("../models/Notification").INotification, {}, {}> & import("../models/Notification").INotification & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    static notifyDonorPledge(params: {
        recipientAddress: string;
        pledgeId: string;
        status: 'CREATED' | 'REVOKED';
    }): Promise<import("mongoose").Document<unknown, {}, import("../models/Notification").INotification, {}, {}> & import("../models/Notification").INotification & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }>;
    static sendSystemAnnouncement(params: {
        recipientAddresses?: string[];
        title: string;
        message: string;
        priority?: NotificationPriority;
        actionUrl?: string;
        actionLabel?: string;
    }): Promise<(import("mongoose").Document<unknown, {}, import("../models/Notification").INotification, {}, {}> & import("../models/Notification").INotification & Required<{
        _id: unknown;
    }> & {
        __v: number;
    })[] | null>;
    static getUserNotifications(recipientAddress: string, unreadOnly?: boolean): Promise<(import("mongoose").Document<unknown, {}, import("../models/Notification").INotification, {}, {}> & import("../models/Notification").INotification & Required<{
        _id: unknown;
    }> & {
        __v: number;
    })[]>;
    static getUnreadCount(recipientAddress: string): Promise<number>;
    static markAsRead(notificationId: string): Promise<(import("mongoose").Document<unknown, {}, import("../models/Notification").INotification, {}, {}> & import("../models/Notification").INotification & Required<{
        _id: unknown;
    }> & {
        __v: number;
    }) | null>;
    static markAllAsRead(recipientAddress: string): Promise<import("mongoose").UpdateWriteOpResult>;
    static deleteNotification(notificationId: string): Promise<void>;
    static cleanupOldNotifications(daysOld?: number): Promise<import("mongodb").DeleteResult>;
}
//# sourceMappingURL=notificationService.d.ts.map