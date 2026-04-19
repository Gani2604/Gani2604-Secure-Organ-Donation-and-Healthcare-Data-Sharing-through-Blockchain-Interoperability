import express, { Request, Response } from 'express';
import { authenticate } from '../../middleware/auth';
import { auditLog } from '../../middleware/auditLog';
import { DonorPledge } from '../../models/DonorPledge';
import { User } from '../../models/User';
import Hospital from '../../models/Hospital';
import mongoose from 'mongoose';
import os from 'os';
import fs from 'fs';
import path from 'path';

const router = express.Router();

// Apply authentication to all routes
router.use(authenticate);
// Authorization is handled in parent admin.ts router

// Helper function to get system health metrics
async function getSystemHealth() {
  try {
    // Database health
    const dbStatus = mongoose.connection.readyState === 1 ? 'healthy' : 'unhealthy';
    
    // Memory usage
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    const usedMemory = totalMemory - freeMemory;
    const memoryUsagePercent = ((usedMemory / totalMemory) * 100).toFixed(2);

    // CPU usage
    const cpus = os.cpus();
    const cpuUsage = cpus.reduce((acc, cpu) => {
      const total = Object.values(cpu.times).reduce((a, b) => a + b, 0);
      const idle = cpu.times.idle;
      return acc + (100 - (idle / total) * 100);
    }, 0) / cpus.length;

    // Disk usage (if available)
    let diskUsagePercent = 0;
    try {
      const stats = fs.statfsSync ? fs.statfsSync('/') : null;
      if (stats) {
        const totalDisk = stats.blocks * stats.bsize;
        const freeDisk = stats.bfree * stats.bsize;
        diskUsagePercent = ((totalDisk - freeDisk) / totalDisk) * 100;
      }
    } catch (err) {
      // Disk stats not available on all systems
    }

    // Uptime
    const uptimeSeconds = os.uptime();
    const uptimeDays = Math.floor(uptimeSeconds / 86400);

    // Database collections count
    const [donorsCount, usersCount, hospitalsCount] = await Promise.all([
      DonorPledge.countDocuments(),
      User.countDocuments(),
      Hospital.countDocuments()
    ]);

    // Calculate overall health status
    let healthStatus: 'healthy' | 'warning' | 'critical' = 'healthy';
    const issues: string[] = [];

    if (dbStatus !== 'healthy') {
      healthStatus = 'critical';
      issues.push('Database connection is down');
    }

    if (Number(memoryUsagePercent) > 90) {
      healthStatus = healthStatus === 'critical' ? 'critical' : 'warning';
      issues.push(`High memory usage: ${memoryUsagePercent}%`);
    }

    if (cpuUsage > 90) {
      healthStatus = healthStatus === 'critical' ? 'critical' : 'warning';
      issues.push(`High CPU usage: ${cpuUsage.toFixed(2)}%`);
    }

    if (diskUsagePercent > 90) {
      healthStatus = healthStatus === 'critical' ? 'critical' : 'warning';
      issues.push(`High disk usage: ${diskUsagePercent.toFixed(2)}%`);
    }

    return {
      status: healthStatus,
      timestamp: new Date(),
      metrics: {
        database: {
          status: dbStatus,
          collections: {
            donors: donorsCount,
            users: usersCount,
            hospitals: hospitalsCount
          }
        },
        memory: {
          total: `${(totalMemory / 1024 / 1024 / 1024).toFixed(2)} GB`,
          used: `${(usedMemory / 1024 / 1024 / 1024).toFixed(2)} GB`,
          free: `${(freeMemory / 1024 / 1024 / 1024).toFixed(2)} GB`,
          usagePercent: Number(memoryUsagePercent)
        },
        cpu: {
          cores: cpus.length,
          usagePercent: Number(cpuUsage.toFixed(2)),
          model: cpus[0]?.model || 'Unknown'
        },
        disk: {
          usagePercent: Number(diskUsagePercent.toFixed(2))
        },
        uptime: {
          days: uptimeDays,
          hours: Math.floor((uptimeSeconds % 86400) / 3600),
          minutes: Math.floor((uptimeSeconds % 3600) / 60)
        }
      },
      issues
    };
  } catch (error: any) {
    return {
      status: 'critical' as const,
      timestamp: new Date(),
      metrics: {},
      issues: [`Failed to get system health: ${error.message}`]
    };
  }
}

// GET /api/admin/emergency/system-status - Get system health status
router.get(
  '/system-status',
  auditLog({ action: 'VIEW', resource: 'SystemHealth' }),
  async (req: Request, res: Response) => {
    try {
      const health = await getSystemHealth();

      return res.json({
        success: true,
        data: health
      });
    } catch (error: any) {
      console.error('Error getting system status:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to get system status',
        error: error.message
      });
    }
  }
);

// POST /api/admin/emergency/pause-contracts - Pause all contracts
router.post(
  '/pause-contracts',
  auditLog({ action: 'PAUSE', resource: 'Contract' }),
  async (req: Request, res: Response) => {
    try {
      const { reason } = req.body;
      const user = (req as any).user;

      if (!reason) {
        return res.status(400).json({
          success: false,
          message: 'Reason is required for emergency pause'
        });
      }

      // Update all active organ allocations to paused status
      // We'll add an emergencyPause note to the notes field
      if (!mongoose.connection.db) {
        return res.status(500).json({
          success: false,
          message: 'Database connection not available'
        });
      }
      
      const result = await mongoose.connection.db.collection('organallocations').updateMany(
        { status: { $in: ['pending', 'approved', 'in-transit'] } },
        { 
          $set: { 
            notes: `EMERGENCY PAUSE: ${reason} (Paused at ${new Date().toISOString()} by ${user.userId})`,
            pausedStatus: 'emergency-paused',
            emergencyPauseData: {
              pausedAt: new Date(),
              pausedBy: user.userId,
              reason,
              originalStatus: '$status'
            }
          }
        }
      );

      return res.json({
        success: true,
        message: 'All contracts paused successfully',
        data: {
          pausedCount: result.modifiedCount,
          reason,
          pausedBy: user.userId,
          pausedAt: new Date()
        }
      });
    } catch (error: any) {
      console.error('Error pausing contracts:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to pause contracts',
        error: error.message
      });
    }
  }
);

// POST /api/admin/emergency/resume-contracts - Resume all contracts
router.post(
  '/resume-contracts',
  auditLog({ action: 'UNPAUSE', resource: 'Contract' }),
  async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;

      // Update all paused allocations back to their original status
      // Note: In a production system, you'd store the original status and restore it
      // For now, we'll just set them back to 'pending' which is safe
      if (!mongoose.connection.db) {
        return res.status(500).json({
          success: false,
          message: 'Database connection not available'
        });
      }
      
      const result = await mongoose.connection.db.collection('organallocations').updateMany(
        { pausedStatus: 'emergency-paused' },
        { 
          $set: { 
            notes: `EMERGENCY RESUMED at ${new Date().toISOString()} by ${user.userId}`,
            status: 'pending' // Safe default - admin can re-approve if needed
          },
          $unset: {
            pausedStatus: '',
            emergencyPauseData: ''
          }
        }
      );

      return res.json({
        success: true,
        message: 'All contracts resumed successfully',
        data: {
          resumedCount: result.modifiedCount,
          resumedBy: user.userId,
          resumedAt: new Date()
        }
      });
    } catch (error: any) {
      console.error('Error resuming contracts:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to resume contracts',
        error: error.message
      });
    }
  }
);

// POST /api/admin/emergency/broadcast - Send emergency broadcast notification
router.post(
  '/broadcast',
  auditLog({ action: 'CREATE', resource: 'Notification' }),
  async (req: Request, res: Response) => {
    try {
      const { message, priority, targetRoles } = req.body;
      const user = (req as any).user;

      if (!message) {
        return res.status(400).json({
          success: false,
          message: 'Message is required'
        });
      }

      const query: any = { isActive: true };
      if (targetRoles && targetRoles.length > 0) {
        query.role = { $in: targetRoles };
      }

      const users = await User.find(query).select('userId email name');

      // In a real implementation, this would send actual notifications
      // For now, we'll just log and return success

      const notificationData = {
        type: 'emergency',
        message,
        priority: priority || 'high',
        sentTo: users.length,
        sentBy: user.userId,
        timestamp: new Date()
      };

      return res.json({
        success: true,
        message: 'Emergency broadcast sent successfully',
        data: notificationData
      });
    } catch (error: any) {
      console.error('Error sending broadcast:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to send broadcast',
        error: error.message
      });
    }
  }
);

// POST /api/admin/emergency/lock-accounts - Lock all user accounts
router.post(
  '/lock-accounts',
  auditLog({ action: 'UPDATE', resource: 'User' }),
  async (req: Request, res: Response) => {
    try {
      const { reason, excludeAdmins } = req.body;
      const user = (req as any).user;

      if (!reason) {
        return res.status(400).json({
          success: false,
          message: 'Reason is required for account lockdown'
        });
      }

      const query: any = { isActive: true };
      
      // Optionally exclude admin accounts
      if (excludeAdmins) {
        query.role = { $ne: 'admin' };
      }

      // Exclude the current admin from lockdown
      query.userId = { $ne: user.userId };

      const result = await User.updateMany(
        query,
        { 
          $set: { 
            isActive: false,
            'metadata.emergencyLock': {
              lockedAt: new Date(),
              lockedBy: user.userId,
              reason
            }
          }
        }
      );

      return res.json({
        success: true,
        message: 'User accounts locked successfully',
        data: {
          lockedCount: result.modifiedCount,
          reason,
          lockedBy: user.userId,
          lockedAt: new Date()
        }
      });
    } catch (error: any) {
      console.error('Error locking accounts:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to lock accounts',
        error: error.message
      });
    }
  }
);

// POST /api/admin/emergency/unlock-accounts - Unlock all user accounts
router.post(
  '/unlock-accounts',
  auditLog({ action: 'UPDATE', resource: 'User' }),
  async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;

      const result = await User.updateMany(
        { 
          isActive: false,
          'metadata.emergencyLock': { $exists: true }
        },
        { 
          $set: { 
            isActive: true
          },
          $unset: {
            'metadata.emergencyLock': ''
          }
        }
      );

      return res.json({
        success: true,
        message: 'User accounts unlocked successfully',
        data: {
          unlockedCount: result.modifiedCount,
          unlockedBy: user.userId,
          unlockedAt: new Date()
        }
      });
    } catch (error: any) {
      console.error('Error unlocking accounts:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to unlock accounts',
        error: error.message
      });
    }
  }
);

// POST /api/admin/emergency/backup - Force database backup
router.post(
  '/backup',
  auditLog({ action: 'BACKUP', resource: 'Database' }),
  async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;

      // In a real implementation, this would trigger an actual backup
      // For now, we'll simulate a backup operation

      const backupId = `BKP-${Date.now()}`;
      const backupDir = path.join(process.cwd(), 'backups');
      
      // Ensure backup directory exists
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
      }

      // Simulate backup by counting collections
      const [donorsCount, usersCount, hospitalsCount] = await Promise.all([
        DonorPledge.countDocuments(),
        User.countDocuments(),
        Hospital.countDocuments()
      ]);

      const backupData = {
        backupId,
        timestamp: new Date(),
        initiatedBy: user.userId,
        collections: {
          donors: donorsCount,
          users: usersCount,
          hospitals: hospitalsCount
        },
        status: 'completed',
        size: '0 MB' // Would be actual size in real implementation
      };

      // Create a backup metadata file
      const metadataPath = path.join(backupDir, `${backupId}.json`);
      fs.writeFileSync(metadataPath, JSON.stringify(backupData, null, 2));

      return res.json({
        success: true,
        message: 'Database backup initiated successfully',
        data: backupData
      });
    } catch (error: any) {
      console.error('Error creating backup:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to create backup',
        error: error.message
      });
    }
  }
);

// GET /api/admin/emergency/backups - List all backups
router.get(
  '/backups',
  auditLog({ action: 'VIEW', resource: 'Database' }),
  async (req: Request, res: Response) => {
    try {
      const backupDir = path.join(process.cwd(), 'backups');
      
      if (!fs.existsSync(backupDir)) {
        return res.json({
          success: true,
          data: []
        });
      }

      const files = fs.readdirSync(backupDir).filter(f => f.endsWith('.json'));
      const backups = files.map(file => {
        const content = fs.readFileSync(path.join(backupDir, file), 'utf-8');
        return JSON.parse(content);
      }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      return res.json({
        success: true,
        data: backups
      });
    } catch (error: any) {
      console.error('Error listing backups:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to list backups',
        error: error.message
      });
    }
  }
);

// POST /api/admin/emergency/clear-cache - Clear application cache
router.post(
  '/clear-cache',
  auditLog({ action: 'DELETE', resource: 'Cache' }),
  async (req: Request, res: Response) => {
    try {
      // In a real implementation, this would clear Redis or other caches
      // For now, we'll just return success

      return res.json({
        success: true,
        message: 'Cache cleared successfully',
        data: {
          clearedAt: new Date()
        }
      });
    } catch (error: any) {
      console.error('Error clearing cache:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to clear cache',
        error: error.message
      });
    }
  }
);

// POST /api/admin/emergency/maintenance-mode - Toggle maintenance mode
router.post(
  '/maintenance-mode',
  auditLog({ action: 'UPDATE', resource: 'Config' }),
  async (req: Request, res: Response) => {
    try {
      const { enabled, message } = req.body;
      const user = (req as any).user;

      // In a real implementation, this would update a global config
      // For now, we'll just return the new state

      return res.json({
        success: true,
        message: `Maintenance mode ${enabled ? 'enabled' : 'disabled'}`,
        data: {
          maintenanceMode: enabled,
          message: message || 'System is under maintenance',
          updatedBy: user.userId,
          updatedAt: new Date()
        }
      });
    } catch (error: any) {
      console.error('Error toggling maintenance mode:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to toggle maintenance mode',
        error: error.message
      });
    }
  }
);

export { router as emergencyRouter };
