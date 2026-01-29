import { Notification, NotificationType, NotificationPriority } from '../models/Notification';
import { logger } from '../utils/logger';

/**
 * Notification Service
 * Handles creation and management of user notifications
 */
export class NotificationService {
  /**
   * Create a new notification
   */
  static async createNotification(params: {
    recipientAddress: string;
    type: NotificationType;
    priority?: NotificationPriority;
    title: string;
    message: string;
    data?: any;
    actionUrl?: string;
    actionLabel?: string;
    expiresAt?: Date;
  }) {
    try {
      const notification = await Notification.create({
        recipientAddress: params.recipientAddress.toLowerCase(),
        type: params.type,
        priority: params.priority || NotificationPriority.MEDIUM,
        title: params.title,
        message: params.message,
        data: params.data || {},
        actionUrl: params.actionUrl,
        actionLabel: params.actionLabel,
        expiresAt: params.expiresAt,
        read: false
      });

      logger.info(`📬 Notification created: ${params.type} for ${params.recipientAddress}`);
      
      // TODO: Emit WebSocket event for real-time notification
      // this.emitNotification(notification);
      
      return notification;
    } catch (error) {
      logger.error('Error creating notification:', error);
      throw error;
    }
  }

  /**
   * Notify about organ match
   */
  static async notifyOrganMatch(params: {
    recipientAddress: string;
    donorId: string;
    organType: string;
    matchScore?: number;
  }) {
    return this.createNotification({
      recipientAddress: params.recipientAddress,
      type: NotificationType.ORGAN_MATCH,
      priority: NotificationPriority.URGENT,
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

  /**
   * Notify about request status change
   */
  static async notifyRequestStatus(params: {
    recipientAddress: string;
    requestId: string;
    status: string;
    organType: string;
  }) {
    const statusMessages: Record<string, string> = {
      PENDING: 'Your organ request has been submitted and is being reviewed.',
      MATCHED: 'Great news! A match has been found for your request.',
      ALLOCATED: 'An organ has been allocated to you. Please contact your coordinator.',
      COMPLETED: 'Your organ transplant request has been completed.',
      CANCELLED: 'Your organ request has been cancelled.',
      REJECTED: 'Your organ request could not be processed.'
    };

    return this.createNotification({
      recipientAddress: params.recipientAddress,
      type: NotificationType.REQUEST_STATUS,
      priority: params.status === 'MATCHED' ? NotificationPriority.URGENT : NotificationPriority.HIGH,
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

  /**
   * Notify about consent granted
   */
  static async notifyConsentGranted(params: {
    recipientAddress: string;
    grantedBy: string;
    recordId: string;
    expiresAt?: Date;
  }) {
    return this.createNotification({
      recipientAddress: params.recipientAddress,
      type: NotificationType.CONSENT_GRANTED,
      priority: NotificationPriority.MEDIUM,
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

  /**
   * Notify about consent revoked
   */
  static async notifyConsentRevoked(params: {
    recipientAddress: string;
    revokedBy: string;
    recordId: string;
  }) {
    return this.createNotification({
      recipientAddress: params.recipientAddress,
      type: NotificationType.CONSENT_REVOKED,
      priority: NotificationPriority.LOW,
      title: '🔒 Medical Record Access Revoked',
      message: 'Access to medical records has been revoked.',
      data: {
        revokedBy: params.revokedBy,
        recordId: params.recordId
      }
    });
  }

  /**
   * Notify about EHR access
   */
  static async notifyEHRAccess(params: {
    recipientAddress: string;
    accessedBy: string;
    recordId: string;
    timestamp: Date;
  }) {
    return this.createNotification({
      recipientAddress: params.recipientAddress,
      type: NotificationType.EHR_ACCESS,
      priority: NotificationPriority.LOW,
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

  /**
   * Notify about donor pledge
   */
  static async notifyDonorPledge(params: {
    recipientAddress: string;
    pledgeId: string;
    status: 'CREATED' | 'REVOKED';
  }) {
    return this.createNotification({
      recipientAddress: params.recipientAddress,
      type: NotificationType.DONOR_PLEDGE,
      priority: NotificationPriority.MEDIUM,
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

  /**
   * Send system announcement
   */
  static async sendSystemAnnouncement(params: {
    recipientAddresses?: string[]; // If empty, send to all users
    title: string;
    message: string;
    priority?: NotificationPriority;
    actionUrl?: string;
    actionLabel?: string;
  }) {
    try {
      if (!params.recipientAddresses || params.recipientAddresses.length === 0) {
        // TODO: Send to all users - would need to fetch all user addresses
        logger.info('System announcement (broadcast): ' + params.title);
        return null;
      }

      const notifications = await Promise.all(
        params.recipientAddresses.map(address =>
          this.createNotification({
            recipientAddress: address,
            type: NotificationType.SYSTEM_ANNOUNCEMENT,
            priority: params.priority || NotificationPriority.MEDIUM,
            title: params.title,
            message: params.message,
            actionUrl: params.actionUrl,
            actionLabel: params.actionLabel
          })
        )
      );

      return notifications;
    } catch (error) {
      logger.error('Error sending system announcement:', error);
      throw error;
    }
  }

  /**
   * Get all notifications for a user
   */
  static async getUserNotifications(recipientAddress: string, unreadOnly: boolean = false) {
    try {
      const notifications = await Notification.find({
        recipientAddress: recipientAddress.toLowerCase(),
        ...(unreadOnly ? { read: false } : {})
      })
        .sort({ createdAt: -1 })
        .limit(50);

      return notifications;
    } catch (error) {
      logger.error('Error fetching notifications:', error);
      throw error;
    }
  }

  /**
   * Get unread count
   */
  static async getUnreadCount(recipientAddress: string) {
    try {
      const count = await Notification.countDocuments({
        recipientAddress: recipientAddress.toLowerCase(),
        read: false
      });

      return count;
    } catch (error) {
      logger.error('Error getting unread count:', error);
      return 0;
    }
  }

  /**
   * Mark notification as read
   */
  static async markAsRead(notificationId: string) {
    try {
      const notification = await Notification.findByIdAndUpdate(
        notificationId,
        { read: true },
        { new: true }
      );

      return notification;
    } catch (error) {
      logger.error('Error marking notification as read:', error);
      throw error;
    }
  }

  /**
   * Mark all notifications as read
   */
  static async markAllAsRead(recipientAddress: string) {
    try {
      const result = await Notification.updateMany(
        { recipientAddress: recipientAddress.toLowerCase(), read: false },
        { read: true }
      );

      logger.info(`✅ Marked ${result.modifiedCount} notifications as read for ${recipientAddress}`);
      return result;
    } catch (error) {
      logger.error('Error marking all notifications as read:', error);
      throw error;
    }
  }

  /**
   * Delete a notification
   */
  static async deleteNotification(notificationId: string) {
    try {
      await Notification.findByIdAndDelete(notificationId);
      logger.info(`🗑️ Notification deleted: ${notificationId}`);
    } catch (error) {
      logger.error('Error deleting notification:', error);
      throw error;
    }
  }

  /**
   * Clean up old read notifications
   */
  static async cleanupOldNotifications(daysOld: number = 30) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const result = await Notification.deleteMany({
        createdAt: { $lt: cutoffDate },
        read: true
      });

      logger.info(`🧹 Cleaned up ${result.deletedCount} old notifications`);
      return result;
    } catch (error) {
      logger.error('Error cleaning up notifications:', error);
      throw error;
    }
  }
}
