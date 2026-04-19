import { Router, Request, Response } from 'express';
import { authenticate, requireRole } from '../../middleware/auth';
import { UserRole } from '../../config/constants';
import { User } from '../../models/User';
import { emailService } from '../../services/email';

const router = Router();

// Notification schema (simple in-memory for now - should be MongoDB model in production)
interface Notification {
  _id: string;
  notificationId: string;
  subject: string;
  message: string;
  recipientType: string;
  recipients: string[];
  sentTo: number;
  sentDate: Date;
  deliveryStatus: {
    delivered: number;
    failed: number;
  };
}

// In-memory storage (replace with MongoDB in production)
const notifications: Notification[] = [];

// Send notification
router.post('/send', authenticate, requireRole([UserRole.ADMIN]), async (req: Request, res: Response) => {
  try {
    const { recipientType, recipients, notificationType, subject, message, sendEmail, sendPush, adminAddress } = req.body;

    if (!subject || !message) {
      return res.status(400).json({
        success: false,
        message: 'Subject and message are required'
      });
    }

    let targetUsers: any[] = [];

    // Get recipients based on type
    if (recipientType === 'all') {
      targetUsers = await User.find({});
    } else if (recipientType === 'patients') {
      targetUsers = await User.find({ role: UserRole.PATIENT });
    } else if (recipientType === 'doctors') {
      targetUsers = await User.find({ role: UserRole.DOCTOR });
    } else if (recipientType === 'specific' && recipients && recipients.length > 0) {
      targetUsers = await User.find({ walletAddress: { $in: recipients } });
    }

    let deliveredCount = 0;
    let failedCount = 0;

    // Send emails if requested
    if (sendEmail && targetUsers.length > 0) {
      for (const user of targetUsers) {
        try {
          if (user.email) {
            const htmlContent = `
              <!DOCTYPE html>
              <html>
              <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                  <h1 style="color: white; margin: 0;">🏥 MedLink Platform</h1>
                </div>
                <div style="background: white; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
                  <h2 style="color: #333; margin-top: 0;">${subject}</h2>
                  <p style="color: #666; line-height: 1.6; white-space: pre-wrap;">${message}</p>
                  <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
                  <p style="color: #999; font-size: 12px; text-align: center;">
                    This is an automated message from MedLink Admin Team.<br>
                    © 2025 MedLink. All rights reserved.
                  </p>
                </div>
              </body>
              </html>
            `;

            const sent = await emailService.sendCustomEmail(
              user.email,
              `[MedLink] ${subject}`,
              htmlContent,
              message
            );

            if (sent) {
              deliveredCount++;
            } else {
              failedCount++;
            }
          }
        } catch (error) {
          console.error(`Failed to send email to ${user.email}:`, error);
          failedCount++;
        }
      }
    } else {
      // If not sending emails, count all as delivered (in-app notifications)
      deliveredCount = targetUsers.length;
    }

    // Store notification in history
    const notification: Notification = {
      _id: Date.now().toString(),
      notificationId: `NOTIF-${Date.now()}`,
      subject,
      message,
      recipientType,
      recipients: targetUsers.map(u => u.walletAddress),
      sentTo: targetUsers.length,
      sentDate: new Date(),
      deliveryStatus: {
        delivered: deliveredCount,
        failed: failedCount
      }
    };

    notifications.unshift(notification); // Add to beginning

    return res.json({
      success: true,
      data: {
        sentCount: targetUsers.length,
        deliveredCount,
        failedCount
      }
    });
  } catch (error: any) {
    console.error('Error sending notification:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send notification',
      error: error.message
    });
  }
});

// Get notification history
router.get('/history', authenticate, requireRole([UserRole.ADMIN]), async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const paginatedNotifications = notifications.slice(skip, skip + limit);

    res.json({
      success: true,
      data: {
        notifications: paginatedNotifications,
        totalNotifications: notifications.length,
        currentPage: page,
        totalPages: Math.ceil(notifications.length / limit)
      }
    });
  } catch (error: any) {
    console.error('Error fetching notification history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch notification history',
      error: error.message
    });
  }
});

// Get notification details
router.get('/details/:notificationId', authenticate, requireRole([UserRole.ADMIN]), async (req: Request, res: Response) => {
  try {
    const { notificationId } = req.params;
    
    const notification = notifications.find(n => n.notificationId === notificationId);

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    return res.json({
      success: true,
      data: notification
    });
  } catch (error: any) {
    console.error('Error fetching notification details:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch notification details',
      error: error.message
    });
  }
});

export { router as notificationsRouter };
