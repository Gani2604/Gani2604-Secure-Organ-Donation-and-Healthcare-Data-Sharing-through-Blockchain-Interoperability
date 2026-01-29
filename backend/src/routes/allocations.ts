import express, { Response } from 'express';
import { authenticateToken as authenticate, requireRole, AuthRequest } from '../middleware/auth';
import { UserRole } from '../config/constants';
import { OrganAllocation } from '../models/OrganAllocation';
import { User } from '../models/User';
import { logger } from '../utils/logger';
import { websocketService } from '../services/websocket';
import { emailService } from '../services/email';

const router = express.Router();

/**
 * @route   GET /api/allocations/history
 * @desc    Get allocation history with filters and pagination
 * @access  Private (Doctor, Admin)
 */
router.get('/history', authenticate, requireRole([UserRole.DOCTOR, UserRole.ADMIN]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      patientAddress,
      donorAddress,
      organType,
      status,
      urgencyLevel,
      fromDate,
      toDate,
      page = '1',
      limit = '10',
      sortBy = 'allocatedAt',
      sortOrder = 'desc'
    } = req.query;

    // Build query
    const query: any = {};

    if (patientAddress) {
      query.patientAddress = (patientAddress as string).toLowerCase();
    }

    if (donorAddress) {
      query.donorAddress = (donorAddress as string).toLowerCase();
    }

    if (organType) {
      query.organType = organType;
    }

    if (status) {
      query.status = status;
    }

    if (urgencyLevel) {
      query.urgencyLevel = urgencyLevel;
    }

    // Date range filter
    if (fromDate || toDate) {
      query.allocatedAt = {};
      if (fromDate) {
        query.allocatedAt.$gte = new Date(fromDate as string);
      }
      if (toDate) {
        query.allocatedAt.$lte = new Date(toDate as string);
      }
    }

    // Pagination
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // Sort
    const sort: any = {};
    sort[sortBy as string] = sortOrder === 'asc' ? 1 : -1;

    // Execute query
    const [allocations, total] = await Promise.all([
      OrganAllocation.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      OrganAllocation.countDocuments(query)
    ]);

    res.json({
      success: true,
      data: {
        allocations,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum)
        }
      }
    });
  } catch (error) {
    logger.error('Error fetching allocation history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch allocation history',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   GET /api/allocations/:allocationId
 * @desc    Get single allocation by ID
 * @access  Private (Doctor, Admin, Patient, Donor)
 */
router.get('/:allocationId', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { allocationId } = req.params;
    const userAddress = req.user?.walletAddress?.toLowerCase();
    const userRole = req.user?.role;

    const allocation = await OrganAllocation.findOne({ allocationId }).lean();

    if (!allocation) {
      res.status(404).json({
        success: false,
        message: 'Allocation not found'
      });
      return;
    }

    // Authorization check: only related parties can view
    const isRelated = 
      userRole === UserRole.ADMIN ||
      userRole === UserRole.DOCTOR ||
      allocation.patientAddress === userAddress ||
      allocation.donorAddress === userAddress;

    if (!isRelated) {
      res.status(403).json({
        success: false,
        message: 'Not authorized to view this allocation'
      });
      return;
    }

    res.json({
      success: true,
      data: allocation
    });
  } catch (error) {
    logger.error('Error fetching allocation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch allocation',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   POST /api/allocations
 * @desc    Create new organ allocation
 * @access  Private (Admin only)
 */
router.post('/', authenticate, requireRole([UserRole.ADMIN]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      patientAddress,
      donorAddress,
      organType,
      bloodType,
      hospitalId,
      urgencyLevel,
      compatibilityScore,
      scheduledSurgeryDate,
      notes,
      txHash
    } = req.body;

    if (!patientAddress || !donorAddress || !organType) {
      res.status(400).json({
        success: false,
        message: 'Patient address, donor address, and organ type are required'
      });
      return;
    }

    // Fetch patient and donor details
    const [patient, donor] = await Promise.all([
      User.findOne({ walletAddress: patientAddress.toLowerCase() }),
      User.findOne({ walletAddress: donorAddress.toLowerCase() })
    ]);

    if (!patient || !donor) {
      res.status(404).json({
        success: false,
        message: 'Patient or donor not found'
      });
      return;
    }

    // Generate allocation ID
    const allocationId = `ALLOC-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // Create allocation
    const allocation = await OrganAllocation.create({
      allocationId,
      patientAddress: patientAddress.toLowerCase(),
      patientName: patient.name,
      donorAddress: donorAddress.toLowerCase(),
      donorName: donor.name,
      organType,
      bloodType,
      hospitalId,
      hospitalName: req.user?.hospitalId,
      urgencyLevel: urgencyLevel || 'medium',
      compatibilityScore: compatibilityScore || 0,
      status: 'pending',
      scheduledSurgeryDate: scheduledSurgeryDate ? new Date(scheduledSurgeryDate) : undefined,
      doctorAddress: req.user?.walletAddress?.toLowerCase(),
      doctorName: req.user?.name,
      notes,
      txHash
    });

    logger.info(`Organ allocation created: ${allocationId}`);

    // Send real-time notifications
    websocketService.notifyOrganAllocation(
      patientAddress.toLowerCase(),
      donorAddress.toLowerCase(),
      organType,
      allocationId
    );

    // Send email notifications
    if (patient.email) {
      try {
        await emailService.sendOrganAllocationEmail(
          patient.email,
          patient.name || 'Patient',
          organType,
          req.user?.hospitalId || 'Hospital'
        );
        logger.info(`Organ allocation email sent to patient ${patient.email}`);
      } catch (emailError) {
        logger.warn(`Failed to send allocation email: ${emailError}`);
      }
    }

    res.status(201).json({
      success: true,
      message: 'Organ allocation created successfully',
      data: allocation
    });
  } catch (error) {
    logger.error('Error creating allocation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create allocation',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   PUT /api/allocations/:allocationId/status
 * @desc    Update allocation status
 * @access  Private (Doctor, Admin)
 */
router.put('/:allocationId/status', authenticate, requireRole([UserRole.DOCTOR, UserRole.ADMIN]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { allocationId } = req.params;
    const { status, notes, cancellationReason } = req.body;

    if (!status) {
      res.status(400).json({
        success: false,
        message: 'Status is required'
      });
      return;
    }

    const updateData: any = {
      status,
      updatedAt: new Date()
    };

    if (notes) {
      updateData.notes = notes;
    }

    if (status === 'cancelled' || status === 'rejected') {
      updateData.cancelledAt = new Date();
      if (cancellationReason) {
        updateData.cancellationReason = cancellationReason;
      }
    }

    if (status === 'completed') {
      updateData.completedAt = new Date();
    }

    const allocation = await OrganAllocation.findOneAndUpdate(
      { allocationId },
      updateData,
      { new: true }
    );

    if (!allocation) {
      res.status(404).json({
        success: false,
        message: 'Allocation not found'
      });
      return;
    }

    logger.info(`Allocation ${allocationId} status updated to ${status}`);

    res.json({
      success: true,
      message: 'Allocation status updated successfully',
      data: allocation
    });
  } catch (error) {
    logger.error('Error updating allocation status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update allocation status',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   GET /api/allocations/stats/summary
 * @desc    Get allocation statistics summary
 * @access  Private (Doctor, Admin)
 */
router.get('/stats/summary', authenticate, requireRole([UserRole.DOCTOR, UserRole.ADMIN]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const stats = await OrganAllocation.aggregate([
      {
        $facet: {
          byStatus: [
            { $group: { _id: '$status', count: { $sum: 1 } } }
          ],
          byOrganType: [
            { $group: { _id: '$organType', count: { $sum: 1 } } }
          ],
          byUrgency: [
            { $group: { _id: '$urgencyLevel', count: { $sum: 1 } } }
          ],
          overall: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                avgCompatibility: { $avg: '$compatibilityScore' },
                completed: {
                  $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
                },
                pending: {
                  $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
                }
              }
            }
          ]
        }
      }
    ]);

    res.json({
      success: true,
      data: stats[0]
    });
  } catch (error) {
    logger.error('Error fetching allocation stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch allocation statistics',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;
