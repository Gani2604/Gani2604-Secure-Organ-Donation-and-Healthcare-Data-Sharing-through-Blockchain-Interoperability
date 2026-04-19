import { Router, Request, Response } from 'express';
import { User } from '../models/User';
import { DonorPledge } from '../models/DonorPledge';
import { OrganAllocation } from '../models/OrganAllocation';
import { OrganRequest } from '../models/OrganRequest';
import { EHRUploadRecord } from '../models/EHRUploadRecord';
import { EventLog } from '../models/EventLog';
import { BloodType, DonorStatus, OrganType } from '../config/constants';

const router = Router();

/**
 * @route GET /api/public/dashboard/stats
 * @desc Public system statistics (matches Admin System Statistics overview, without recent activity)
 * @access Public
 */
router.get('/dashboard/stats', async (req: Request, res: Response) => {
  try {
    const { fromDate, toDate } = req.query;

    const isDateOnly = (value: unknown): value is string => {
      return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
    };

    const toUtcStartOfDay = (dateOnly: string) => new Date(`${dateOnly}T00:00:00.000Z`);
    const toUtcEndOfDay = (dateOnly: string) => new Date(`${dateOnly}T23:59:59.999Z`);

    const parseEndDate = (value: unknown): Date => {
      if (isDateOnly(value)) return toUtcEndOfDay(value.trim());
      const parsed = value ? new Date(String(value)) : new Date();
      return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    };

    const parseStartDate = (value: unknown, fallbackEndDate: Date): Date => {
      if (isDateOnly(value)) return toUtcStartOfDay(value.trim());
      const parsed = value
        ? new Date(String(value))
        : new Date(fallbackEndDate.getTime() - 30 * 24 * 60 * 60 * 1000);
      return Number.isNaN(parsed.getTime())
        ? new Date(fallbackEndDate.getTime() - 30 * 24 * 60 * 60 * 1000)
        : parsed;
    };

    const endDate = parseEndDate(toDate);
    const startDate = parseStartDate(fromDate, endDate);

    const [
      totalUsers,
      previousUsers,
      verifiedDonors,
      previousDonors,
      completedAllocations,
      previousAllocations,
      ehrRecords,
      previousEHR,
      blockchainTxs,
      registrationTrend,
      donorsByBloodType,
      organRequestsByType,
      ehrUploadsTrend,
      allocationStatusCounts
    ] = await Promise.all([
      // Total users
      User.countDocuments({}),
      User.countDocuments({ createdAt: { $lt: startDate } }),

      // Verified donors
      DonorPledge.countDocuments({ status: DonorStatus.VERIFIED }),
      DonorPledge.countDocuments({ status: DonorStatus.VERIFIED, createdAt: { $lt: startDate } }),

      // Completed allocations
      OrganAllocation.countDocuments({ status: 'completed', completedAt: { $gte: startDate, $lte: endDate } }),
      OrganAllocation.countDocuments({ status: 'completed', completedAt: { $lt: startDate } }),

      // EHR uploads within range (stored in EHRUploadRecord)
      EHRUploadRecord.aggregate([
        { $addFields: { uploadedAtDate: { $toDate: '$uploadedAt' } } },
        { $match: { uploadedAtDate: { $gte: startDate, $lte: endDate } } },
        { $count: 'count' }
      ]).then((rows: any[]) => rows?.[0]?.count || 0),
      EHRUploadRecord.aggregate([
        { $addFields: { uploadedAtDate: { $toDate: '$uploadedAt' } } },
        { $match: { uploadedAtDate: { $lt: startDate } } },
        { $count: 'count' }
      ]).then((rows: any[]) => rows?.[0]?.count || 0),

      // Blockchain transactions
      EventLog.countDocuments({}),

      // Registration trend
      User.aggregate([
        { $match: { createdAt: { $gte: startDate, $lte: endDate } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, date: '$_id', count: 1 } }
      ]),

      // Donors by blood type
      DonorPledge.aggregate([
        { $match: { status: { $in: [DonorStatus.VERIFIED, DonorStatus.ACTIVE] } } },
        {
          $group: {
            _id: '$bloodType',
            count: { $sum: 1 }
          }
        },
        {
          $project: {
            _id: 0,
            bloodType: '$_id',
            count: 1
          }
        }
      ]),

      // Organ requests by type
      OrganRequest.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: '$organType',
            count: { $sum: 1 }
          }
        },
        {
          $project: {
            _id: 0,
            organ: '$_id',
            count: 1
          }
        }
      ]),

      // EHR uploads trend
      EHRUploadRecord.aggregate([
        { $addFields: { uploadedAtDate: { $toDate: '$uploadedAt' } } },
        { $match: { uploadedAtDate: { $gte: startDate, $lte: endDate } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$uploadedAtDate' } },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, date: '$_id', count: 1 } }
      ]),

      // Allocation status breakdown
      OrganAllocation.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ])
    ]);

    const usersGrowth = previousUsers > 0 ? ((totalUsers - previousUsers) / previousUsers) * 100 : 0;
    const donorsGrowth = previousDonors > 0 ? ((verifiedDonors - previousDonors) / previousDonors) * 100 : 0;
    const allocationsGrowth = previousAllocations > 0 ? ((completedAllocations - previousAllocations) / previousAllocations) * 100 : 0;
    const ehrGrowth = previousEHR > 0 ? ((ehrRecords - previousEHR) / previousEHR) * 100 : 0;

    const allocationSuccess = {
      successful: allocationStatusCounts.find((a: any) => a._id === 'completed')?.count || 0,
      failed: allocationStatusCounts.find((a: any) => a._id === 'cancelled')?.count || 0,
      pending: allocationStatusCounts.find((a: any) => a._id === 'pending')?.count || 0
    };

    const donorsByBloodTypeTransformed = (donorsByBloodType || []).map((d: any) => ({
      bloodType: BloodType[d.bloodType],
      count: d.count
    }));

    const organRequestsByTypeTransformed = (organRequestsByType || []).map((o: any) => ({
      organ: OrganType[o.organ],
      count: o.count
    }));

    return res.json({
      success: true,
      data: {
        overview: {
          totalUsers,
          totalUsersGrowth: Math.round(usersGrowth * 10) / 10,
          verifiedDonors,
          verifiedDonorsGrowth: Math.round(donorsGrowth * 10) / 10,
          completedAllocations,
          completedAllocationsGrowth: Math.round(allocationsGrowth * 10) / 10,
          ehrRecords,
          ehrRecordsGrowth: Math.round(ehrGrowth * 10) / 10,
          blockchainTransactions: blockchainTxs
        },
        registrationTrend,
        donorsByBloodType: donorsByBloodTypeTransformed,
        organRequestsByType: organRequestsByTypeTransformed,
        ehrUploadsTrend,
        allocationSuccess
      }
    });
  } catch (error: any) {
    console.error('❌ Error fetching public statistics:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch public statistics',
      error: error?.message
    });
  }
});

export default router;
