"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const notificationService_1 = require("../services/notificationService");
const Notification_1 = require("../models/Notification");
const logger_1 = require("../utils/logger");
const router = express_1.default.Router();
router.get('/:walletAddress', async (req, res) => {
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
        const notifications = await notificationService_1.NotificationService.getUserNotifications(walletAddress, unreadOnly === 'true');
        return res.json({
            success: true,
            data: notifications,
            count: notifications.length
        });
    }
    catch (error) {
        logger_1.logger.error('Error fetching notifications:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch notifications'
        });
    }
});
router.get('/:walletAddress/unread-count', async (req, res) => {
    try {
        const { walletAddress } = req.params;
        if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid wallet address format'
            });
        }
        const count = await notificationService_1.NotificationService.getUnreadCount(walletAddress);
        return res.json({
            success: true,
            data: { count }
        });
    }
    catch (error) {
        logger_1.logger.error('Error getting unread count:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to get unread count'
        });
    }
});
router.put('/:id/read', async (req, res) => {
    try {
        const { id } = req.params;
        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'Notification ID is required'
            });
        }
        const notification = await notificationService_1.NotificationService.markAsRead(id);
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
    }
    catch (error) {
        logger_1.logger.error('Error marking notification as read:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to mark notification as read'
        });
    }
});
router.put('/:walletAddress/read-all', async (req, res) => {
    try {
        const { walletAddress } = req.params;
        if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid wallet address format'
            });
        }
        await notificationService_1.NotificationService.markAllAsRead(walletAddress);
        return res.json({
            success: true,
            message: 'All notifications marked as read'
        });
    }
    catch (error) {
        logger_1.logger.error('Error marking all as read:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to mark all as read'
        });
    }
});
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'Notification ID is required'
            });
        }
        await notificationService_1.NotificationService.deleteNotification(id);
        return res.json({
            success: true,
            message: 'Notification deleted'
        });
    }
    catch (error) {
        logger_1.logger.error('Error deleting notification:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to delete notification'
        });
    }
});
router.post('/test/:walletAddress', async (req, res) => {
    try {
        const { walletAddress } = req.params;
        const { type, title, message } = req.body;
        if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid wallet address format'
            });
        }
        const notification = await notificationService_1.NotificationService.createNotification({
            recipientAddress: walletAddress,
            type: type || Notification_1.NotificationType.SYSTEM_ANNOUNCEMENT,
            priority: Notification_1.NotificationPriority.MEDIUM,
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
    }
    catch (error) {
        logger_1.logger.error('Error creating test notification:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to create test notification'
        });
    }
});
exports.default = router;
//# sourceMappingURL=notifications.js.map