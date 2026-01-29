"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationService = void 0;
const Notification_1 = require("../models/Notification");
const logger_1 = require("../utils/logger");
class NotificationService {
    static async createNotification(params) {
        try {
            const notification = await Notification_1.Notification.create({
                recipientAddress: params.recipientAddress.toLowerCase(),
                type: params.type,
                priority: params.priority || Notification_1.NotificationPriority.MEDIUM,
                title: params.title,
                message: params.message,
                data: params.data || {},
                actionUrl: params.actionUrl,
                actionLabel: params.actionLabel,
                expiresAt: params.expiresAt,
                read: false
            });
            logger_1.logger.info(`📬 Notification created: ${params.type} for ${params.recipientAddress}`);
            return notification;
        }
        catch (error) {
            logger_1.logger.error('Error creating notification:', error);
            throw error;
        }
    }
    static async notifyOrganMatch(params) {
        return this.createNotification({
            recipientAddress: params.recipientAddress,
            type: Notification_1.NotificationType.ORGAN_MATCH,
            priority: Notification_1.NotificationPriority.URGENT,
            title: '🎯 Potential Organ Match Found!',
            message: `A potential ${params.organType} donor has been identified. Match score: ${params.matchScore || 'N/A'}. Please review the details.`,
            data: {
                donorId: params.donorId,
                organType: params.organType,
                matchScore: params.matchScore
            },
            actionUrl: '/dashboard/matches',
            actionLabel: 'View Match'
        });
    }
    static async notifyRequestStatus(params) {
        const statusMessages = {
            PENDING: 'Your organ request has been submitted and is being reviewed.',
            MATCHED: 'Great news! A match has been found for your request.',
            ALLOCATED: 'An organ has been allocated to you. Please contact your coordinator.',
            COMPLETED: 'Your organ transplant request has been completed.',
            CANCELLED: 'Your organ request has been cancelled.',
            REJECTED: 'Your organ request could not be processed.'
        };
        return this.createNotification({
            recipientAddress: params.recipientAddress,
            type: Notification_1.NotificationType.REQUEST_STATUS,
            priority: params.status === 'MATCHED' ? Notification_1.NotificationPriority.URGENT : Notification_1.NotificationPriority.HIGH,
            title: `Request Status: ${params.status}`,
            message: statusMessages[params.status] || `Your ${params.organType} request status has been updated to ${params.status}.`,
            data: {
                requestId: params.requestId,
                status: params.status,
                organType: params.organType
            },
            actionUrl: '/dashboard/my-requests',
            actionLabel: 'View Request'
        });
    }
    static async notifyConsentGranted(params) {
        return this.createNotification({
            recipientAddress: params.recipientAddress,
            type: Notification_1.NotificationType.CONSENT_GRANTED,
            priority: Notification_1.NotificationPriority.MEDIUM,
            title: '🔓 Medical Record Access Granted',
            message: `You have been granted access to view medical records. ${params.expiresAt ? `Access expires on ${new Date(params.expiresAt).toLocaleDateString()}.` : ''}`,
            data: {
                grantedBy: params.grantedBy,
                recordId: params.recordId,
                expiresAt: params.expiresAt
            },
            actionUrl: '/dashboard/ehr',
            actionLabel: 'View Records'
        });
    }
    static async notifyConsentRevoked(params) {
        return this.createNotification({
            recipientAddress: params.recipientAddress,
            type: Notification_1.NotificationType.CONSENT_REVOKED,
            priority: Notification_1.NotificationPriority.LOW,
            title: '🔒 Medical Record Access Revoked',
            message: 'Access to medical records has been revoked.',
            data: {
                revokedBy: params.revokedBy,
                recordId: params.recordId
            }
        });
    }
    static async notifyEHRAccess(params) {
        return this.createNotification({
            recipientAddress: params.recipientAddress,
            type: Notification_1.NotificationType.EHR_ACCESS,
            priority: Notification_1.NotificationPriority.LOW,
            title: '👁️ Medical Record Accessed',
            message: `Your medical record was accessed by a healthcare provider on ${params.timestamp.toLocaleString()}.`,
            data: {
                accessedBy: params.accessedBy,
                recordId: params.recordId,
                timestamp: params.timestamp
            },
            actionUrl: '/dashboard/ehr',
            actionLabel: 'View Access Log'
        });
    }
    static async notifyDonorPledge(params) {
        return this.createNotification({
            recipientAddress: params.recipientAddress,
            type: Notification_1.NotificationType.DONOR_PLEDGE,
            priority: Notification_1.NotificationPriority.MEDIUM,
            title: params.status === 'CREATED' ? '❤️ Donor Pledge Confirmed' : '⚠️ Donor Pledge Revoked',
            message: params.status === 'CREATED'
                ? 'Your organ donation pledge has been successfully registered. Thank you for your generosity!'
                : 'Your organ donation pledge has been revoked.',
            data: {
                pledgeId: params.pledgeId,
                status: params.status
            },
            actionUrl: '/dashboard/pledge-status',
            actionLabel: 'View Pledge'
        });
    }
    static async sendSystemAnnouncement(params) {
        try {
            if (!params.recipientAddresses || params.recipientAddresses.length === 0) {
                logger_1.logger.info('System announcement (broadcast): ' + params.title);
                return null;
            }
            const notifications = await Promise.all(params.recipientAddresses.map(address => this.createNotification({
                recipientAddress: address,
                type: Notification_1.NotificationType.SYSTEM_ANNOUNCEMENT,
                priority: params.priority || Notification_1.NotificationPriority.MEDIUM,
                title: params.title,
                message: params.message,
                actionUrl: params.actionUrl,
                actionLabel: params.actionLabel
            })));
            return notifications;
        }
        catch (error) {
            logger_1.logger.error('Error sending system announcement:', error);
            throw error;
        }
    }
    static async getUserNotifications(recipientAddress, unreadOnly = false) {
        try {
            const notifications = await Notification_1.Notification.find({
                recipientAddress: recipientAddress.toLowerCase(),
                ...(unreadOnly ? { read: false } : {})
            })
                .sort({ createdAt: -1 })
                .limit(50);
            return notifications;
        }
        catch (error) {
            logger_1.logger.error('Error fetching notifications:', error);
            throw error;
        }
    }
    static async getUnreadCount(recipientAddress) {
        try {
            const count = await Notification_1.Notification.countDocuments({
                recipientAddress: recipientAddress.toLowerCase(),
                read: false
            });
            return count;
        }
        catch (error) {
            logger_1.logger.error('Error getting unread count:', error);
            return 0;
        }
    }
    static async markAsRead(notificationId) {
        try {
            const notification = await Notification_1.Notification.findByIdAndUpdate(notificationId, { read: true }, { new: true });
            return notification;
        }
        catch (error) {
            logger_1.logger.error('Error marking notification as read:', error);
            throw error;
        }
    }
    static async markAllAsRead(recipientAddress) {
        try {
            const result = await Notification_1.Notification.updateMany({ recipientAddress: recipientAddress.toLowerCase(), read: false }, { read: true });
            logger_1.logger.info(`✅ Marked ${result.modifiedCount} notifications as read for ${recipientAddress}`);
            return result;
        }
        catch (error) {
            logger_1.logger.error('Error marking all notifications as read:', error);
            throw error;
        }
    }
    static async deleteNotification(notificationId) {
        try {
            await Notification_1.Notification.findByIdAndDelete(notificationId);
            logger_1.logger.info(`🗑️ Notification deleted: ${notificationId}`);
        }
        catch (error) {
            logger_1.logger.error('Error deleting notification:', error);
            throw error;
        }
    }
    static async cleanupOldNotifications(daysOld = 30) {
        try {
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - daysOld);
            const result = await Notification_1.Notification.deleteMany({
                createdAt: { $lt: cutoffDate },
                read: true
            });
            logger_1.logger.info(`🧹 Cleaned up ${result.deletedCount} old notifications`);
            return result;
        }
        catch (error) {
            logger_1.logger.error('Error cleaning up notifications:', error);
            throw error;
        }
    }
}
exports.NotificationService = NotificationService;
//# sourceMappingURL=notificationService.js.map