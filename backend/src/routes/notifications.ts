import express from 'express';
import { NotificationService } from '../services/notificationService';
import { NotificationType, NotificationPriority } from '../models/Notification';
import { logger } from '../utils/logger';

const router = express.Router();

/**
 * GET /api/notifications/:walletAddress
 * Get all notifications for a user
 */
router.get('/:walletAddress',
  async (req: express.Request, res: express.Response) => {
    try {
      console.log(`⚠️ DEV MODE: Bypassing authentication for /${req.params.walletAddress}`);
      
      const { walletAddress } = req.params;
      const { unreadOnly } = req.query;
      
      if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid wallet address format'
        });
      }

      const notifications = await NotificationService.getUserNotifications(
        walletAddress,
        unreadOnly === 'true'
      );

      return res.json({
        success: true,
        data: notifications,
        count: notifications.length
      });
    } catch (error) {
      logger.error('Error fetching notifications:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch notifications'
      });
    }
  }
);

/**
 * GET /api/notifications/:walletAddress/unread-count
 * Get unread notification count
 */
router.get('/:walletAddress/unread-count',
  async (req: express.Request, res: express.Response) => {
    try {
      const { walletAddress } = req.params;
      
      if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid wallet address format'
        });
      }

      const count = await NotificationService.getUnreadCount(walletAddress);

      return res.json({
        success: true,
        data: { count }
      });
    } catch (error) {
      logger.error('Error getting unread count:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to get unread count'
      });
    }
  }
);

/**
 * PUT /api/notifications/:id/read
 * Mark notification as read
 */
router.put('/:id/read',
  async (req: express.Request, res: express.Response) => {
    try {
      const { id } = req.params;

      if (!id) {
        return res.status(400).json({
          success: false,
          message: 'Notification ID is required'
        });
      }

      const notification = await NotificationService.markAsRead(id);

      if (!notification) {
        return res.status(404).json({
          success: false,
          message: 'Notification not found'
        });
      }

      return res.json({
        success: true,
        message: 'Notification marked as read',
        data: notification
      });
    } catch (error) {
      logger.error('Error marking notification as read:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to mark notification as read'
      });
    }
  }
);

/**
 * PUT /api/notifications/:walletAddress/read-all
 * Mark all notifications as read for a user
 */
router.put('/:walletAddress/read-all',
  async (req: express.Request, res: express.Response) => {
    try {
      const { walletAddress } = req.params;
      
      if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid wallet address format'
        });
      }

      await NotificationService.markAllAsRead(walletAddress);

      return res.json({
        success: true,
        message: 'All notifications marked as read'
      });
    } catch (error) {
      logger.error('Error marking all as read:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to mark all as read'
      });
    }
  }
);

/**
 * DELETE /api/notifications/:id
 * Delete a notification
 */
router.delete('/:id',
  async (req: express.Request, res: express.Response) => {
    try {
      const { id } = req.params;

      if (!id) {
        return res.status(400).json({
          success: false,
          message: 'Notification ID is required'
        });
      }

      await NotificationService.deleteNotification(id);

      return res.json({
        success: true,
        message: 'Notification deleted'
      });
    } catch (error) {
      logger.error('Error deleting notification:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete notification'
      });
    }
  }
);

/**
 * POST /api/notifications/test/:walletAddress
 * Create a test notification (for development/testing)
 */
router.post('/test/:walletAddress',
  async (req: express.Request, res: express.Response) => {
    try {
      const { walletAddress } = req.params;
      const { type, title, message } = req.body;
      
      if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid wallet address format'
        });
      }

      const notification = await NotificationService.createNotification({
        recipientAddress: walletAddress,
        type: type || NotificationType.SYSTEM_ANNOUNCEMENT,
        priority: NotificationPriority.MEDIUM,
        title: title || 'Test Notification',
        message: message || 'This is a test notification',
        actionUrl: '/dashboard',
        actionLabel: 'Go to Dashboard'
      });

      return res.json({
        success: true,
        message: 'Test notification created',
        data: notification
      });
    } catch (error) {
      logger.error('Error creating test notification:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to create test notification'
      });
    }
  }
);

export default router;
