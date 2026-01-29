import express, { Request, Response } from 'express';
import { Config, defaultConfigs } from '../../models/Config';
import { authenticate, requireRole } from '../../middleware/auth';
import { UserRole } from '../../config/constants';
import { auditLog } from '../../middleware/auditLog';
import { emailService } from '../../services/email';
import { blockchainConfig } from '../../config/blockchain';

const router = express.Router();

/**
 * Get all configuration settings
 * GET /api/admin/config
 */
router.get(
  '/',
  authenticate,
  requireRole([UserRole.ADMIN]),
  auditLog({ action: 'VIEW', resource: 'Config', description: 'Viewed system configuration' }),
  async (req: Request, res: Response) => {
    try {
      const configs = await Config.find().select('-__v').lean();

      // If no configs exist, return defaults
      if (configs.length === 0) {
        return res.json({
          success: true,
          data: {
            blockchain: defaultConfigs.blockchain,
            security: defaultConfigs.security,
            notifications: defaultConfigs.notifications,
            platform: defaultConfigs.platform
          }
        });
      }

      // Build response object from configs
      const configData: any = {};
      for (const config of configs) {
        configData[config.category] = config.settings;
      }

      return res.json({
        success: true,
        data: configData
      });
    } catch (error: any) {
      console.error('Error fetching config:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch configuration',
        error: error.message
      });
    }
  }
);

/**
 * Get configuration by category
 * GET /api/admin/config/:category
 */
router.get(
  '/:category',
  authenticate,
  requireRole([UserRole.ADMIN]),
  async (req: Request, res: Response) => {
    try {
      const { category } = req.params;

      if (!category || !['blockchain', 'security', 'notifications', 'platform'].includes(category)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category'
        });
      }

      const config = await Config.findOne({ category }).select('-__v').lean();

      if (!config) {
        // Return default config for category
        return res.json({
          success: true,
          data: (defaultConfigs as any)[category as string]
        });
      }

      return res.json({
        success: true,
        data: config.settings
      });
    } catch (error: any) {
      console.error('Error fetching config category:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch configuration',
        error: error.message
      });
    }
  }
);

/**
 * Update configuration
 * PUT /api/admin/config/:category
 */
router.put(
  '/:category',
  authenticate,
  requireRole([UserRole.ADMIN]),
  auditLog({ 
    action: 'UPDATE_CONFIG', 
    resource: 'Config', 
    description: 'Updated system configuration',
    includeBody: true
  }),
  async (req: Request, res: Response) => {
    try {
      const { category } = req.params;
      const { settings } = req.body;

      if (!category || !['blockchain', 'security', 'notifications', 'platform'].includes(category)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category'
        });
      }

      if (!settings) {
        return res.status(400).json({
          success: false,
          message: 'Settings are required'
        });
      }

      const user = (req as any).user;

      // Find existing config or create new one
      let config = await Config.findOne({ category });

      if (config) {
        // Update existing
        config.settings = settings;
        config.lastUpdated = new Date();
        config.updatedBy = {
          userId: user._id.toString(),
          walletAddress: user.walletAddress,
          role: user.role
        };
        config.version += 1;
        await config.save();
      } else {
        // Create new
        config = new Config({
          configId: `CFG-${(category as string).toUpperCase()}-${Date.now()}`,
          category,
          settings,
          lastUpdated: new Date(),
          updatedBy: {
            userId: user._id.toString(),
            walletAddress: user.walletAddress,
            role: user.role
          },
          version: 1
        });
        await config.save();
      }

      return res.json({
        success: true,
        message: 'Configuration updated successfully',
        data: config
      });
    } catch (error: any) {
      console.error('Error updating config:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update configuration',
        error: error.message
      });
    }
  }
);

/**
 * Test email configuration
 * POST /api/admin/config/test/email
 */
router.post(
  '/test/email',
  authenticate,
  requireRole([UserRole.ADMIN]),
  auditLog({ 
    action: 'TEST_CONNECTION', 
    resource: 'Config', 
    description: 'Tested email configuration' 
  }),
  async (req: Request, res: Response) => {
    try {
      const { testEmail } = req.body;

      if (!testEmail) {
        return res.status(400).json({
          success: false,
          message: 'Test email address is required'
        });
      }

      // Check if email service is enabled
      if (!emailService.isEnabled()) {
        return res.status(400).json({
          success: false,
          message: 'Email service is not configured. Please check SMTP settings in .env file.'
        });
      }

      // Send test email
      const success = await emailService.sendCustomEmail(
        testEmail,
        'MedLink - Test Email',
        `
          <html>
            <body style="font-family: Arial, sans-serif; padding: 20px;">
              <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                <h1 style="color: white; margin: 0;">✅ Email Test Successful</h1>
              </div>
              <div style="background: white; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
                <p>This is a test email from MedLink Healthcare Platform.</p>
                <p>If you're seeing this message, your email configuration is working correctly!</p>
                <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
                <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
                <p style="color: #999; font-size: 12px; text-align: center;">
                  © 2025 MedLink. All rights reserved.
                </p>
              </div>
            </body>
          </html>
        `,
        'This is a test email from MedLink Healthcare Platform.'
      );

      if (success) {
        return res.json({
          success: true,
          message: `Test email sent successfully to ${testEmail}`
        });
      } else {
        return res.status(500).json({
          success: false,
          message: 'Failed to send test email. Check server logs for details.'
        });
      }
    } catch (error: any) {
      console.error('Error testing email:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to test email configuration',
        error: error.message
      });
    }
  }
);

/**
 * Test blockchain configuration
 * POST /api/admin/config/test/blockchain
 */
router.post(
  '/test/blockchain',
  authenticate,
  requireRole([UserRole.ADMIN]),
  auditLog({ 
    action: 'TEST_CONNECTION', 
    resource: 'Config', 
    description: 'Tested blockchain configuration' 
  }),
  async (req: Request, res: Response) => {
    try {
      const provider = blockchainConfig.getProvider();
      
      if (!provider) {
        return res.status(500).json({
          success: false,
          message: 'Blockchain provider is not initialized'
        });
      }

      // Test connection by getting block number
      const blockNumber = await provider.getBlockNumber();
      
      // Get network info
      const network = await provider.getNetwork();

      return res.json({
        success: true,
        message: 'Blockchain connection successful',
        data: {
          connected: true,
          blockNumber,
          networkId: Number(network.chainId),
          networkName: network.name
        }
      });
    } catch (error: any) {
      console.error('Error testing blockchain:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to connect to blockchain',
        error: error.message,
        data: {
          connected: false,
          hint: 'Make sure Ganache is running at http://localhost:7545'
        }
      });
    }
  }
);

/**
 * Reset configuration to defaults
 * POST /api/admin/config/reset/:category
 */
router.post(
  '/reset/:category',
  authenticate,
  requireRole([UserRole.ADMIN]),
  auditLog({ 
    action: 'UPDATE_CONFIG', 
    resource: 'Config', 
    description: 'Reset configuration to defaults' 
  }),
  async (req: Request, res: Response) => {
    try {
      const { category } = req.params;

      if (!category || !['blockchain', 'security', 'notifications', 'platform'].includes(category)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category'
        });
      }

      const user = (req as any).user;
      const defaultSettings = (defaultConfigs as any)[category as string];

      // Find and update or create
      let config = await Config.findOne({ category });

      if (config) {
        config.settings = defaultSettings;
        config.lastUpdated = new Date();
        config.updatedBy = {
          userId: user._id.toString(),
          walletAddress: user.walletAddress,
          role: user.role
        };
        config.version += 1;
        await config.save();
      } else {
        config = new Config({
          configId: `CFG-${(category as string).toUpperCase()}-${Date.now()}`,
          category,
          settings: defaultSettings,
          lastUpdated: new Date(),
          updatedBy: {
            userId: user._id.toString(),
            walletAddress: user.walletAddress,
            role: user.role
          },
          version: 1
        });
        await config.save();
      }

      return res.json({
        success: true,
        message: 'Configuration reset to defaults successfully',
        data: config
      });
    } catch (error: any) {
      console.error('Error resetting config:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to reset configuration',
        error: error.message
      });
    }
  }
);

export { router as configRouter };
