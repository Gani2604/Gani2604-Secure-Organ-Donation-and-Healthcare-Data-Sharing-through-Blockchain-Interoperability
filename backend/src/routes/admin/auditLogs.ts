import express, { Request, Response } from 'express';
import { AuditLog } from '../../models/AuditLog';
import { authenticate, requireRole } from '../../middleware/auth';
import { UserRole } from '../../config/constants';
import { auditLog } from '../../middleware/auditLog';

const router = express.Router();

/**
 * Get audit logs with filters and pagination
 * GET /api/admin/audit-logs
 */
router.get(
  '/', 
  authenticate, 
  requireRole([UserRole.ADMIN]),
  auditLog({ action: 'VIEW', resource: 'AuditLog', description: 'Viewed audit logs' }),
  async (req: Request, res: Response) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const skip = (page - 1) * limit;

      // Build filter query
      const filter: any = {};

      // Filter by action
      if (req.query.action && req.query.action !== 'all') {
        filter.action = req.query.action;
      }

      // Filter by resource
      if (req.query.resource && req.query.resource !== 'all') {
        filter.resource = req.query.resource;
      }

      // Filter by status
      if (req.query.status && req.query.status !== 'all') {
        filter.status = req.query.status;
      }

      // Filter by user
      if (req.query.userId) {
        filter['user.userId'] = req.query.userId;
      }

      // Filter by wallet address
      if (req.query.walletAddress) {
        filter['user.walletAddress'] = req.query.walletAddress;
      }

      // Filter by date range
      if (req.query.startDate || req.query.endDate) {
        filter.timestamp = {};
        if (req.query.startDate) {
          filter.timestamp.$gte = new Date(req.query.startDate as string);
        }
        if (req.query.endDate) {
          filter.timestamp.$lte = new Date(req.query.endDate as string);
        }
      }

      // Search in description
      if (req.query.search) {
        filter['details.description'] = { $regex: req.query.search, $options: 'i' };
      }

      // Get total count
      const total = await AuditLog.countDocuments(filter);

      // Get paginated logs
      const logs = await AuditLog.find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .select('-__v')
        .lean();

      return res.json({
        success: true,
        data: {
          logs,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
          }
        }
      });
    } catch (error: any) {
      console.error('Error fetching audit logs:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch audit logs',
        error: error.message
      });
    }
  }
);

/**
 * Get audit log details by ID
 * GET /api/admin/audit-logs/:id
 */
router.get(
  '/:id',
  authenticate,
  requireRole([UserRole.ADMIN]),
  auditLog({ action: 'VIEW', resource: 'AuditLog', description: 'Viewed audit log details' }),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const log = await AuditLog.findById(id).select('-__v').lean();

      if (!log) {
        return res.status(404).json({
          success: false,
          message: 'Audit log not found'
        });
      }

      return res.json({
        success: true,
        data: log
      });
    } catch (error: any) {
      console.error('Error fetching audit log details:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch audit log details',
        error: error.message
      });
    }
  }
);

/**
 * Export audit logs to CSV
 * GET /api/admin/audit-logs/export/csv
 */
router.get(
  '/export/csv',
  authenticate,
  requireRole([UserRole.ADMIN]),
  auditLog({ action: 'EXPORT_DATA', resource: 'AuditLog', description: 'Exported audit logs to CSV' }),
  async (req: Request, res: Response) => {
    try {
      // Build filter query (same as list endpoint)
      const filter: any = {};

      if (req.query.action && req.query.action !== 'all') {
        filter.action = req.query.action;
      }

      if (req.query.resource && req.query.resource !== 'all') {
        filter.resource = req.query.resource;
      }

      if (req.query.status && req.query.status !== 'all') {
        filter.status = req.query.status;
      }

      if (req.query.startDate || req.query.endDate) {
        filter.timestamp = {};
        if (req.query.startDate) {
          filter.timestamp.$gte = new Date(req.query.startDate as string);
        }
        if (req.query.endDate) {
          filter.timestamp.$lte = new Date(req.query.endDate as string);
        }
      }

      // Get all matching logs (limit to 10000 for safety)
      const logs = await AuditLog.find(filter)
        .sort({ timestamp: -1 })
        .limit(10000)
        .select('-__v -_id')
        .lean();

      // Convert to CSV
      const csvHeaders = [
        'Log ID',
        'User ID',
        'Wallet Address',
        'Email',
        'Role',
        'Action',
        'Resource',
        'Resource ID',
        'Description',
        'IP Address',
        'Status',
        'Error Message',
        'Timestamp'
      ];

      const csvRows = logs.map((log: any) => [
        log.logId,
        log.user.userId,
        log.user.walletAddress,
        log.user.email || '',
        log.user.role,
        log.action,
        log.resource,
        log.resourceId || '',
        log.details.description,
        log.ipAddress || '',
        log.status,
        log.errorMessage || '',
        new Date(log.timestamp).toISOString()
      ]);

      // Build CSV content
      const csvContent = [
        csvHeaders.join(','),
        ...csvRows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      ].join('\n');

      // Set headers for CSV download
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="audit-logs-${Date.now()}.csv"`);

      return res.send(csvContent);
    } catch (error: any) {
      console.error('Error exporting audit logs:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to export audit logs',
        error: error.message
      });
    }
  }
);

/**
 * Get audit log statistics
 * GET /api/admin/audit-logs/stats
 */
router.get(
  '/stats/summary',
  authenticate,
  requireRole([UserRole.ADMIN]),
  async (req: Request, res: Response) => {
    try {
      const now = new Date();
      const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const last30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      // Get counts
      const [total, last24hCount, last7dCount, last30dCount, failureCount] = await Promise.all([
        AuditLog.countDocuments(),
        AuditLog.countDocuments({ timestamp: { $gte: last24h } }),
        AuditLog.countDocuments({ timestamp: { $gte: last7d } }),
        AuditLog.countDocuments({ timestamp: { $gte: last30d } }),
        AuditLog.countDocuments({ status: 'failure' })
      ]);

      // Get action distribution
      const actionStats = await AuditLog.aggregate([
        { $group: { _id: '$action', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]);

      // Get resource distribution
      const resourceStats = await AuditLog.aggregate([
        { $group: { _id: '$resource', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]);

      // Get top users
      const topUsers = await AuditLog.aggregate([
        { $group: { _id: '$user.walletAddress', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 }
      ]);

      return res.json({
        success: true,
        data: {
          total,
          last24h: last24hCount,
          last7d: last7dCount,
          last30d: last30dCount,
          failures: failureCount,
          actionDistribution: actionStats,
          resourceDistribution: resourceStats,
          topUsers
        }
      });
    } catch (error: any) {
      console.error('Error fetching audit log stats:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch audit log statistics',
        error: error.message
      });
    }
  }
);

export { router as auditLogsRouter };
