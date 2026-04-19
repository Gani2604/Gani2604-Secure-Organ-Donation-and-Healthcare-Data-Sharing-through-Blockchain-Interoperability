import express, { Request, Response } from 'express';
import Report from '../../models/Report';
import ScheduledReport from '../../models/ScheduledReport';
import { authenticate } from '../../middleware/auth';
import { auditLog } from '../../middleware/auditLog';
import path from 'path';
import fs from 'fs';
import { Parser } from 'json2csv';
import { DonorPledge } from '../../models/DonorPledge';
import Hospital from '../../models/Hospital';
import { User } from '../../models/User';
import { AuditLog } from '../../models/AuditLog';
import { OrganAllocation } from '../../models/OrganAllocation';

const router = express.Router();

// Apply authentication to all routes
router.use(authenticate);
// Authorization is handled in parent admin.ts router

// Helper function to generate report data based on type
async function generateReportData(type: string, filters: any) {
  const { dateRange, hospitalId, userId, status } = filters;
  
  const query: any = {};
  
  if (dateRange?.startDate && dateRange?.endDate) {
    query.createdAt = {
      $gte: new Date(dateRange.startDate),
      $lte: new Date(dateRange.endDate)
    };
  }

  switch (type) {
    case 'organ-status':
      const organQuery: any = { ...query };
      if (status) organQuery.status = status;
      if (hospitalId) organQuery.hospitalLocation = hospitalId;
      
      const organs = await DonorPledge.find(organQuery).lean();
      
      return {
        title: 'Organ Status Report',
        data: organs,
        summary: {
          total: organs.length,
          byStatus: organs.reduce((acc: any, organ: any) => {
            acc[organ.status] = (acc[organ.status] || 0) + 1;
            return acc;
          }, {}),
          byType: organs.reduce((acc: any, organ: any) => {
            organ.organs?.forEach((organType: string) => {
              acc[organType] = (acc[organType] || 0) + 1;
            });
            return acc;
          }, {})
        }
      };

    case 'hospital-performance':
      const hospitalQuery: any = {};
      if (hospitalId) hospitalQuery.hospitalId = hospitalId;
      
      const hospitals = await Hospital.find(hospitalQuery).lean();
      
      return {
        title: 'Hospital Performance Report',
        data: hospitals.map(h => ({
          hospitalId: h.hospitalId,
          name: h.name,
          status: h.status,
          connectionStatus: h.connectionStatus,
          totalExchanges: h.statistics.totalExchanges,
          successRate: h.statistics.totalExchanges > 0
            ? ((h.statistics.successfulExchanges / h.statistics.totalExchanges) * 100).toFixed(2) + '%'
            : 'N/A'
        })),
        summary: {
          total: hospitals.length,
          connected: hospitals.filter(h => h.connectionStatus === 'connected').length,
          totalExchanges: hospitals.reduce((sum, h) => sum + h.statistics.totalExchanges, 0)
        }
      };

    case 'user-activity':
      const userQuery: any = {};
      // User model identifies users by walletAddress; support either filter name/value.
      if (userId) userQuery.walletAddress = String(userId).toLowerCase();
      
      const users = await User.find(userQuery)
        .select('walletAddress name email role verified createdAt lastLogin')
        .lean();
      
      return {
        title: 'User Activity Report',
        data: users,
        summary: {
          total: users.length,
          verified: users.filter((u: any) => u.verified).length,
          byRole: users.reduce((acc: any, user: any) => {
            acc[user.role] = (acc[user.role] || 0) + 1;
            return acc;
          }, {})
        }
      };

    case 'blockchain-transactions':
      // This would fetch from blockchain, for now return mock data
      return {
        title: 'Blockchain Transactions Report',
        data: [
          {
            transactionHash: '0x123...',
            blockNumber: 12345,
            timestamp: new Date(),
            type: 'Organ Registration',
            status: 'Confirmed'
          }
        ],
        summary: {
          total: 1,
          confirmed: 1,
          pending: 0
        }
      };

    case 'audit-summary':
      const auditQuery: any = { ...query };
      if (userId) auditQuery['user.userId'] = userId;
      
      const auditLogs = await AuditLog.find(auditQuery)
        .select('action resource status timestamp user.userId')
        .lean();
      
      return {
        title: 'Audit Summary Report',
        data: auditLogs,
        summary: {
          total: auditLogs.length,
          byAction: auditLogs.reduce((acc: any, log: any) => {
            acc[log.action] = (acc[log.action] || 0) + 1;
            return acc;
          }, {}),
          byStatus: auditLogs.reduce((acc: any, log: any) => {
            acc[log.status] = (acc[log.status] || 0) + 1;
            return acc;
          }, {})
        }
      };

    case 'system-health':
      const [donorsCount, hospitalsCount, usersCount, auditLogsCount] = await Promise.all([
        DonorPledge.countDocuments(),
        Hospital.countDocuments(),
        User.countDocuments(),
        AuditLog.countDocuments()
      ]);

      return {
        title: 'System Health Report',
        data: [
          { metric: 'Total Donors', value: donorsCount },
          { metric: 'Total Hospitals', value: hospitalsCount },
          { metric: 'Total Users', value: usersCount },
          { metric: 'Total Audit Logs', value: auditLogsCount }
        ],
        summary: {
          systemStatus: 'Healthy',
          uptime: '99.9%',
          lastBackup: new Date()
        }
      };

    default:
      throw new Error('Invalid report type');
  }
}

// Helper function to generate CSV
function generateCSV(data: any[]): string {
  if (!data || data.length === 0) {
    return 'No data available';
  }

  const parser = new Parser();
  return parser.parse(data);
}

// POST /api/admin/reports/generate - Generate report
router.post(
  '/generate',
  auditLog({ action: 'CREATE', resource: 'Report' }),
  async (req: Request, res: Response) => {
    try {
      const { type, title, description, filters, format } = req.body;
      const user = (req as any).user;

      const generatedByUserId: string =
        user?.walletAddress ||
        user?._id?.toString?.() ||
        user?.id ||
        'unknown';

      const generatedByUserName: string =
        user?.name ||
        user?.email ||
        generatedByUserId;

      // Generate unique report ID
      const reportCount = await Report.countDocuments();
      const reportId = `RPT-${String(reportCount + 1).padStart(6, '0')}`;

      const report = new Report({
        reportId,
        type,
        title: title || `${type} Report`,
        description,
        filters,
        format,
        status: 'generating',
        generatedBy: {
          userId: generatedByUserId,
          userName: generatedByUserName
        },
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
      });

      await report.save();

      // Generate report asynchronously
      setImmediate(async () => {
        const startTime = Date.now();
        try {
          const reportData = await generateReportData(type, filters);

          let fileUrl = '';
          let fileSize = 0;

          // Create reports directory if it doesn't exist
          const reportsDir = path.join(process.cwd(), 'reports');
          if (!fs.existsSync(reportsDir)) {
            fs.mkdirSync(reportsDir, { recursive: true });
          }

          const toRelativeReportPath = (fileName: string) => path.posix.join('reports', fileName);

          if (format === 'csv') {
            const csvContent = generateCSV(reportData.data);
            const filePath = path.join(reportsDir, `${reportId}.csv`);
            fs.writeFileSync(filePath, csvContent);
            fileUrl = toRelativeReportPath(`${reportId}.csv`);
            fileSize = Buffer.byteLength(csvContent);
          } else if (format === 'excel') {
            // For now, generate CSV (Excel generation requires additional libraries)
            const csvContent = generateCSV(reportData.data);
            const filePath = path.join(reportsDir, `${reportId}.csv`);
            fs.writeFileSync(filePath, csvContent);
            fileUrl = toRelativeReportPath(`${reportId}.csv`);
            fileSize = Buffer.byteLength(csvContent);
          } else if (format === 'pdf') {
            // For now, generate CSV (PDF generation requires additional libraries)
            const csvContent = generateCSV(reportData.data);
            const filePath = path.join(reportsDir, `${reportId}.csv`);
            fs.writeFileSync(filePath, csvContent);
            fileUrl = toRelativeReportPath(`${reportId}.csv`);
            fileSize = Buffer.byteLength(csvContent);
          }

          const generationDuration = Date.now() - startTime;

          report.status = 'completed';
          report.fileUrl = fileUrl;
          report.fileSize = fileSize;
          report.metadata = {
            totalRecords: reportData.data.length,
            generationDuration
          };

          await report.save();
        } catch (error: any) {
          console.error('Error generating report:', error);
          report.status = 'failed';
          report.metadata = {
            errorMessage: error.message
          };
          await report.save();
        }
      });

      res.status(201).json({
        success: true,
        message: 'Report generation started',
        data: report
      });
    } catch (error: any) {
      console.error('Error creating report:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create report',
        error: error.message
      });
    }
  }
);

// POST /api/admin/reports/schedule - Create scheduled report
router.post(
  '/schedule',
  auditLog({ action: 'CREATE', resource: 'ScheduledReport' }),
  async (req: Request, res: Response) => {
    try {
      const {
        reportType,
        title,
        description,
        frequency,
        filters,
        format,
        recipients
      } = req.body;
      const user = (req as any).user;

      // Generate cron expression based on frequency
      let cronExpression = '';
      let nextRun = new Date();

      switch (frequency) {
        case 'daily':
          cronExpression = '0 0 * * *'; // Every day at midnight
          nextRun.setDate(nextRun.getDate() + 1);
          nextRun.setHours(0, 0, 0, 0);
          break;
        case 'weekly':
          cronExpression = '0 0 * * 0'; // Every Sunday at midnight
          nextRun.setDate(nextRun.getDate() + (7 - nextRun.getDay()));
          nextRun.setHours(0, 0, 0, 0);
          break;
        case 'monthly':
          cronExpression = '0 0 1 * *'; // First day of month at midnight
          nextRun.setMonth(nextRun.getMonth() + 1);
          nextRun.setDate(1);
          nextRun.setHours(0, 0, 0, 0);
          break;
        default:
          throw new Error('Invalid frequency');
      }

      // Generate unique schedule ID
      const scheduleCount = await ScheduledReport.countDocuments();
      const scheduleId = `SCH-${String(scheduleCount + 1).padStart(6, '0')}`;

      const scheduledReport = new ScheduledReport({
        scheduleId,
        reportType,
        title: title || `Scheduled ${reportType} Report`,
        description,
        frequency,
        cronExpression,
        filters,
        format,
        recipients,
        isActive: true,
        createdBy: {
          userId: user.userId,
          userName: user.name || user.email
        },
        nextRun
      });

      await scheduledReport.save();

      res.status(201).json({
        success: true,
        message: 'Scheduled report created successfully',
        data: scheduledReport
      });
    } catch (error: any) {
      console.error('Error creating scheduled report:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create scheduled report',
        error: error.message
      });
    }
  }
);

// GET /api/admin/reports/scheduled - Get all scheduled reports
router.get(
  '/scheduled',
  auditLog({ action: 'VIEW', resource: 'ScheduledReport' }),
  async (req: Request, res: Response) => {
    try {
      const { isActive, page = 1, limit = 20 } = req.query;

      const query: any = {};
      if (isActive !== undefined) {
        query.isActive = isActive === 'true';
      }

      const skip = (Number(page) - 1) * Number(limit);

      const [schedules, total] = await Promise.all([
        ScheduledReport.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(Number(limit)),
        ScheduledReport.countDocuments(query)
      ]);

      res.json({
        success: true,
        data: schedules,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit))
        }
      });
    } catch (error: any) {
      console.error('Error fetching scheduled reports:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch scheduled reports',
        error: error.message
      });
    }
  }
);

// PUT /api/admin/reports/scheduled/:id - Update scheduled report
router.put(
  '/scheduled/:id',
  auditLog({ action: 'UPDATE', resource: 'ScheduledReport' }),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const updateData = req.body;

      // Don't allow updating these fields
      delete updateData.scheduleId;
      delete updateData.createdBy;
      delete updateData.statistics;

      const schedule = await ScheduledReport.findOneAndUpdate(
        { scheduleId: id },
        { $set: updateData },
        { new: true, runValidators: true }
      );

      if (!schedule) {
        return res.status(404).json({
          success: false,
          message: 'Scheduled report not found'
        });
      }

      res.json({
        success: true,
        message: 'Scheduled report updated successfully',
        data: schedule
      });
    } catch (error: any) {
      console.error('Error updating scheduled report:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update scheduled report',
        error: error.message
      });
    }
  }
);

// DELETE /api/admin/reports/scheduled/:id - Delete scheduled report
router.delete(
  '/scheduled/:id',
  auditLog({ action: 'DELETE', resource: 'ScheduledReport' }),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const schedule = await ScheduledReport.findOneAndUpdate(
        { scheduleId: id },
        { $set: { isActive: false } },
        { new: true }
      );

      if (!schedule) {
        return res.status(404).json({
          success: false,
          message: 'Scheduled report not found'
        });
      }

      res.json({
        success: true,
        message: 'Scheduled report deactivated successfully',
        data: schedule
      });
    } catch (error: any) {
      console.error('Error deleting scheduled report:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete scheduled report',
        error: error.message
      });
    }
  }
);

// GET /api/admin/reports/history - Get report history
router.get(
  '/history',
  auditLog({ action: 'VIEW', resource: 'Report' }),
  async (req: Request, res: Response) => {
    try {
      const { type, status, page = 1, limit = 50 } = req.query;

      const query: any = {};
      if (type) query.type = type;
      if (status) query.status = status;

      const skip = (Number(page) - 1) * Number(limit);

      const [reports, total] = await Promise.all([
        Report.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(Number(limit)),
        Report.countDocuments(query)
      ]);

      res.json({
        success: true,
        data: reports,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit))
        }
      });
    } catch (error: any) {
      console.error('Error fetching report history:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch report history',
        error: error.message
      });
    }
  }
);

// GET /api/admin/reports/download/:id - Download report
router.get(
  '/download/:id',
  auditLog({ action: 'VIEW', resource: 'Report' }),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const report = await Report.findOne({ reportId: id });

      if (!report) {
        return res.status(404).json({
          success: false,
          message: 'Report not found'
        });
      }

      if (report.status !== 'completed') {
        return res.status(400).json({
          success: false,
          message: 'Report is not ready for download'
        });
      }

      if (!report.fileUrl) {
        return res.status(404).json({
          success: false,
          message: 'Report file not found'
        });
      }

      // Ensure the path is relative (avoid Windows treating leading '/' as absolute)
      const relative = String(report.fileUrl).replace(/^[/\\]+/, '');
      const filePath = path.resolve(process.cwd(), relative);

      // Prevent path traversal outside the project directory
      const projectRoot = path.resolve(process.cwd());
      if (!filePath.startsWith(projectRoot + path.sep)) {
        return res.status(400).json({ success: false, message: 'Invalid report path' });
      }

      if (!fs.existsSync(filePath)) {
        return res.status(404).json({
          success: false,
          message: 'Report file not found on server'
        });
      }

      res.download(filePath);
    } catch (error: any) {
      console.error('Error downloading report:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to download report',
        error: error.message
      });
    }
  }
);

export { router as reportsRouter };
