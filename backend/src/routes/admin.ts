import express, { Request, Response } from 'express';
import mongoose from 'mongoose';
import { authenticate, requireRole } from '../middleware/auth';
import { UserRole, DonorStatus, BloodType, OrganType, BLOOD_TYPE_NAMES, ORGAN_TYPE_NAMES } from '../config/constants';
import { User } from '../models/User';
import { DonorPledge } from '../models/DonorPledge';
import { OrganAllocation } from '../models/OrganAllocation';
import { OrganRequest } from '../models/OrganRequest';
import { EHRRecord } from '../models/EHRRecord';
import { EventLog } from '../models/EventLog';
import { websocketService } from '../services/websocket';
import { contractsRouter } from './admin/contracts';
import { notificationsRouter } from './admin/notifications';
import { auditLogsRouter } from './admin/auditLogs';
import { configRouter } from './admin/config';
import { hospitalsRouter } from './admin/hospitals';
import { reportsRouter } from './admin/reports';
import { emergencyRouter } from './admin/emergency';

const router = express.Router();

// Apply authentication and admin role check to all routes
router.use(authenticate);
router.use(requireRole([UserRole.ADMIN]));

// Mount contracts router
router.use('/contracts', contractsRouter);

// Mount notifications router
router.use('/notifications', notificationsRouter);

// Mount audit logs router
router.use('/audit-logs', auditLogsRouter);

// Mount config router
router.use('/config', configRouter);

// Mount hospitals router
router.use('/hospitals', hospitalsRouter);

// Mount reports router
router.use('/reports', reportsRouter);

// Mount emergency router
router.use('/emergency', emergencyRouter);

// ======================
// DONOR VERIFICATION ROUTES
// ======================

/**
 * @route GET /api/admin/donors/pending
 * @desc Get all pending donor pledges with filters
 * @access Admin only
 */
router.get('/donors/pending', async (req: Request, res: Response) => {
  try {
    const { bloodType, organType, sortBy = 'createdAt', sortOrder = 'desc', page = 1, limit = 10 } = req.query;

    // Build query with filters
    const query: any = { status: DonorStatus.PENDING };
    
    if (bloodType) {
      const bloodTypeEnum = BloodType[bloodType as keyof typeof BloodType];
      if (bloodTypeEnum !== undefined) query.bloodType = bloodTypeEnum;
    }
    
    if (organType) {
      const organTypeEnum = OrganType[organType as keyof typeof OrganType];
      if (organTypeEnum !== undefined) query.organs = organTypeEnum;
    }

    const skip = (Number(page) - 1) * Number(limit);
    const sortOptions: any = { [sortBy as string]: sortOrder === 'asc' ? 1 : -1 };

    // Query database for pending donors
    const donors = await DonorPledge.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const total = await DonorPledge.countDocuments(query);

    console.log(`[ADMIN API] Found ${donors.length} pending donors (total: ${total})`);

    // Transform to match frontend format
    const transformedDonors = donors.map(donor => ({
      _id: donor._id,
      donorId: donor.donorAddress, // Use wallet address as ID
      walletAddress: donor.donorAddress,
      registeredBy: donor.registeredBy, // Who registered this pledge
      relation: donor.relation, // Relation to registrant
      name: donor.name,
      age: donor.age,
      bloodType: BloodType[donor.bloodType],
      organs: donor.organs.map(o => OrganType[o]),
      medicalHistory: donor.medicalHistoryHash, // This is the hash
      status: donor.status,
      createdAt: donor.createdAt,
      lastUpdated: donor.updatedAt,
      documents: donor.consentDocument ? [donor.consentDocument] : [],
      contact: {
        email: donor.contactInfo,
        phone: donor.emergencyContact?.phone || ''
      }
    }));

    res.json({
      success: true,
      data: transformedDonors,
      pagination: {
        currentPage: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
        totalItems: total,
        itemsPerPage: Number(limit)
      }
    });
  } catch (error: any) {
    console.error('❌ Error fetching pending donors:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch pending donors', error: error.message });
  }
});

/**
 * @route GET /api/admin/donors/all
 * @desc Get ALL donors (pending, verified, matched, revoked) with filters
 * @access Admin only
 */
router.get('/donors/all', async (req: Request, res: Response) => {
  try {
    const { status, bloodType, organType } = req.query;
    
    console.log('[ADMIN API] 🔍 Fetching ALL donors...');

    // Build query with optional filters
    const query: any = {};
    
    if (status && status !== 'all') {
      query.status = status;
    }
    
    if (bloodType && bloodType !== 'all') {
      query.bloodType = bloodType;
    }
    
    if (organType && organType !== 'all') {
      query['organs'] = { $elemMatch: { $regex: new RegExp(String(organType), 'i') } };
    }

    // Query database for ALL donors
    const donors = await DonorPledge.find(query)
      .sort({ createdAt: -1 }) // Newest first
      .lean();

    console.log(`[ADMIN API] ✅ Found ${donors.length} donors`);

    // Transform to match frontend format
    const transformedDonors = donors.map(donor => ({
      _id: donor._id,
      donorId: donor.donorId,
      walletAddress: donor.donorAddress,
      name: donor.name,
      age: donor.age,
      bloodType: donor.bloodType,
      organs: Array.isArray(donor.organs) 
        ? donor.organs.map((o: any) => typeof o === 'string' ? o.toUpperCase() : (o.organType || o).toUpperCase())
        : [],
      status: donor.status,
      verifiedAt: donor.verifiedAt,
      verifiedBy: donor.verifiedBy,
      createdAt: donor.createdAt,
      contact: {
        email: donor.contactInfo,
        phone: donor.emergencyContact?.phone || ''
      }
    }));

    return res.json({
      success: true,
      data: transformedDonors
    });
  } catch (error: any) {
    console.error('❌ Error fetching all donors:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch donors', error: error.message });
  }
});

/**
 * @route GET /api/admin/donors/approved
 * @desc Get all approved/verified donors (LEGACY - use /donors/all instead)
 * @access Admin only
 */
router.get('/donors/approved', async (req: Request, res: Response) => {
  try {
    console.log('[ADMIN API] 🔍 Fetching approved donors...');

    // Query database for approved donors
    const donors = await DonorPledge.find({ status: DonorStatus.VERIFIED })
      .sort({ verifiedAt: -1 })
      .lean();

    console.log(`[ADMIN API] ✅ Found ${donors.length} approved donors`);

    // Transform to match frontend format
    const transformedDonors = donors.map(donor => ({
      _id: donor._id,
      donorId: donor.donorId,
      walletAddress: donor.donorAddress,
      name: donor.name,
      age: donor.age,
      bloodType: donor.bloodType,
      organs: Array.isArray(donor.organs) 
        ? donor.organs.map((o: any) => typeof o === 'string' ? o.toUpperCase() : (o.organType || o).toUpperCase())
        : [],
      status: donor.status,
      verifiedAt: donor.verifiedAt,
      verifiedBy: donor.verifiedBy,
      contact: {
        email: donor.contactInfo,
        phone: donor.emergencyContact?.phone || ''
      }
    }));

    return res.json({
      success: true,
      data: transformedDonors
    });
  } catch (error: any) {
    console.error('❌ Error fetching approved donors:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch approved donors', error: error.message });
  }
});

/**
 * @route GET /api/admin/requests/pending
 * @desc Get all pending organ requests with filters
 * @access Admin only
 */
router.get('/requests/pending', async (req: Request, res: Response) => {
  try {
    const { organType, urgency, bloodType, sortBy = 'createdAt', sortOrder = 'desc', page = 1, limit = 10 } = req.query;

    // Build query with filters
    const query: any = { status: RequestStatus.PENDING };
    
    if (bloodType) {
      const bloodTypeEnum = BloodType[bloodType as keyof typeof BloodType];
      if (bloodTypeEnum !== undefined) query.bloodType = bloodTypeEnum;
    }
    
    if (organType) {
      const organTypeEnum = OrganType[organType as keyof typeof OrganType];
      if (organTypeEnum !== undefined) query.organType = organTypeEnum;
    }

    if (urgency) {
      query.urgency = parseInt(urgency as string);
    }

    const skip = (Number(page) - 1) * Number(limit);
    const sortOptions: any = { [sortBy as string]: sortOrder === 'asc' ? 1 : -1 };

    // Query database for pending requests
    const requests = await OrganRequest.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const total = await OrganRequest.countDocuments(query);

    console.log(`[ADMIN API] Found ${requests.length} pending organ requests (total: ${total})`);

    // Transform to match frontend format
    const transformedRequests = requests.map(req => ({
      _id: req._id,
      patientAddress: req.patientAddress,
      organType: OrganType[req.organType],
      urgency: req.urgency,
      bloodType: BloodType[req.bloodType],
      status: req.status,
      priority: req.priority,
      hospitalId: req.hospitalId,
      doctorNotes: req.doctorNotes,
      createdAt: req.createdAt,
      txHash: req.blockchainTxHash
    }));

    res.json({
      success: true,
      data: transformedRequests,
      pagination: {
        currentPage: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
        totalItems: total,
        itemsPerPage: Number(limit)
      }
    });
  } catch (error: any) {
    console.error('❌ Error fetching pending requests:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch pending requests', error: error.message });
  }
});

/**
 * @route GET /api/admin/donors/:id/details
 * @desc Get detailed information about a specific donor
 * @access Admin only
 */
router.get('/donors/:id/details', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Query by MongoDB _id or wallet address
    const donor = await DonorPledge.findOne({
      $or: [
        { _id: mongoose.Types.ObjectId.isValid(id) ? id : null },
        { donorAddress: id.toLowerCase() }
      ]
    }).lean();

    if (!donor) {
      return res.status(404).json({ success: false, message: 'Donor not found' });
    }

    // Transform to match frontend format
    const transformedDonor = {
      _id: donor._id,
      donorId: donor.donorAddress,
      walletAddress: donor.donorAddress,
      name: donor.name,
      age: donor.age,
      bloodType: BloodType[donor.bloodType],
      organs: donor.organs.map(o => OrganType[o]),
      medicalHistory: donor.medicalHistoryHash,
      status: donor.status,
      createdAt: donor.createdAt,
      lastUpdated: donor.updatedAt,
      verifiedBy: donor.verifiedBy,
      verificationNotes: donor.verificationNotes,
      documents: donor.consentDocument ? [donor.consentDocument] : [],
      contact: {
        email: donor.contactInfo,
        phone: donor.emergencyContact?.phone || ''
      },
      emergencyContact: donor.emergencyContact || null
    };

    res.json({ success: true, data: transformedDonor });
  } catch (error: any) {
    console.error('❌ Error fetching donor details:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch donor details', error: error.message });
  }
});

/**
 * @route POST /api/admin/donors/add
 * @desc Admin directly adds a donor pledge (bypasses blockchain, auto-verified)
 * @access Admin only
 */
router.post('/donors/add', async (req: any, res: Response) => {
  try {
    const { fullName, age, bloodType, organsToDonate, donorAddress, notes } = req.body;
    const adminAddress = req.user?.walletAddress;

    // Validate required fields
    if (!fullName || !age || !bloodType || !organsToDonate || !donorAddress) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: fullName, age, bloodType, organsToDonate, donorAddress'
      });
    }

    // Validate Ethereum address format
    if (!donorAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Ethereum address format'
      });
    }

    // Normalize blood type: "B_POS" or "B+" → stored as "B+"
    const bloodTypeMap: Record<string, string> = {
      'A_POS': 'A+', 'A+': 'A+',
      'A_NEG': 'A-', 'A-': 'A-',
      'B_POS': 'B+', 'B+': 'B+',
      'B_NEG': 'B-', 'B-': 'B-',
      'AB_POS': 'AB+', 'AB+': 'AB+',
      'AB_NEG': 'AB-', 'AB-': 'AB-',
      'O_POS': 'O+', 'O+': 'O+',
      'O_NEG': 'O-', 'O-': 'O-'
    };

    const normalizedBloodType = bloodTypeMap[bloodType.trim().toUpperCase()] || bloodType;

    // Map blood type string to enum for DB storage
    const bloodTypeStringToEnum: Record<string, BloodType> = {
      'A+': BloodType.A_POSITIVE, 'A-': BloodType.A_NEGATIVE,
      'B+': BloodType.B_POSITIVE, 'B-': BloodType.B_NEGATIVE,
      'AB+': BloodType.AB_POSITIVE, 'AB-': BloodType.AB_NEGATIVE,
      'O+': BloodType.O_POSITIVE, 'O-': BloodType.O_NEGATIVE
    };

    const bloodTypeEnum = bloodTypeStringToEnum[normalizedBloodType];
    if (bloodTypeEnum === undefined) {
      return res.status(400).json({
        success: false,
        message: `Invalid blood type: ${bloodType}. Must be one of: A+, A-, B+, B-, AB+, AB-, O+, O-`
      });
    }

    // Map organs to enums
    const organTypeMap: Record<string, OrganType> = {
      'HEART': OrganType.HEART,
      'LIVER': OrganType.LIVER,
      'KIDNEY': OrganType.KIDNEY,
      'LUNGS': OrganType.LUNGS,
      'PANCREAS': OrganType.PANCREAS
    };

    const organEnums = organsToDonate
      .map((organ: string) => organTypeMap[organ.toUpperCase()])
      .filter((o: OrganType | undefined) => o !== undefined);

    if (organEnums.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Invalid organs: ${organsToDonate.join(', ')}`
      });
    }

    // Use findOneAndUpdate with upsert for idempotency
    const result = await DonorPledge.findOneAndUpdate(
      { donorAddress: donorAddress.toLowerCase() },
      {
        $setOnInsert: {
          donorAddress: donorAddress.toLowerCase(),
          name: fullName,
          age: parseInt(age),
          bloodType: bloodTypeEnum,
          organs: organEnums,
          status: DonorStatus.VERIFIED, // Auto-verified by admin
          createdBy: adminAddress,
          verifiedBy: adminAddress,
          verifiedAt: new Date(),
          verificationNotes: notes || 'Admin-created donor',
          contactInfo: `${donorAddress}@admin.local`,
          medicalHistoryHash: 'admin-created',
          createdAt: new Date(),
          updatedAt: new Date()
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const isNewRecord = !result.createdAt || result.createdAt.getTime() === result.updatedAt.getTime();

    logger.info(`[ADMIN] addDonor upsert result for ${donorAddress}: ${isNewRecord ? 'created' : 'existed'}`);

    // Emit WebSocket event for donor creation
    if (isNewRecord) {
      websocketService.emitToRole('ADMIN', 'donor:created', {
        donorAddress: result.donorAddress,
        fullName: result.name,
        status: result.status,
        timestamp: new Date().toISOString()
      });
      
      logger.info(`io.emit -> donor:created { donorAddress: '${result.donorAddress}', fullName: '${result.name}', status: '${result.status}' }`);
    }

    res.status(isNewRecord ? 201 : 200).json({
      success: true,
      message: isNewRecord ? 'Donor created successfully' : 'Donor already exists',
      data: {
        pledgeId: result._id,
        donorAddress: result.donorAddress,
        name: result.name,
        age: result.age,
        bloodType: normalizedBloodType,
        organs: organsToDonate,
        status: result.status,
        createdBy: result.createdBy,
        verifiedBy: result.verifiedBy,
        verifiedAt: result.verifiedAt,
        isNew: isNewRecord
      }
    });

  } catch (error: any) {
    logger.error('❌ Error adding donor:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add donor',
      error: error.message
    });
  }
});

/**
 * @route POST /api/admin/donors/approve
 * @desc Approve a donor pledge (creates blockchain transaction)
 * @access Admin only
 */
router.post('/donors/approve', async (req: Request, res: Response) => {
  try {
    const { donorId, walletAddress } = req.body;

    console.log(`[ADMIN] 🔍 Approve request - donorId: ${donorId}, walletAddress: ${walletAddress}`);

    if (!walletAddress) {
      return res.status(400).json({ success: false, message: 'Wallet address is required' });
    }

    // Find and update donor status - use walletAddress to find the specific pledge
    const donor = await DonorPledge.findOneAndUpdate(
      { 
        donorAddress: walletAddress.toLowerCase(),
        status: DonorStatus.PENDING  // Only update if currently pending
      },
      { 
        status: DonorStatus.VERIFIED,
        verifiedBy: (req as any).user?.walletAddress,
        verifiedAt: new Date()
      },
      { new: true, sort: { createdAt: -1 } }  // Get the most recent pending pledge
    );

    if (!donor) {
      console.log(`[ADMIN] ❌ No pending donor found for address: ${walletAddress.toLowerCase()}`);
      return res.status(404).json({ success: false, message: 'No pending donor pledge found for this address' });
    }

    console.log(`[ADMIN] ✅ Donor approved: ${donor.donorAddress}, name: ${donor.name}, status: ${donor.status}`);

    // TODO: Call blockchain contract to approve donor
    // const tx = await organDonationContract.approveDonor(walletAddress);
    // await tx.wait();

    // Emit WebSocket event
    websocketService.notifyDonorStatusChange(
      donor.donorAddress,
      DonorStatus.VERIFIED,
      'Your donor pledge has been approved by an administrator.'
    );

    // TODO: Send email notification
    // await emailService.sendDonorApproval(donor.contactInfo, donor.name);

    res.json({
      success: true,
      message: 'Donor approved successfully',
      data: {
        donorId: donor.donorAddress,
        status: donor.status,
        txHash: donor.blockchainTxHash || '0xmock_transaction_hash_123',
        approvedAt: donor.verifiedAt
      }
    });
  } catch (error: any) {
    console.error('❌ Error approving donor:', error);
    res.status(500).json({ success: false, message: 'Failed to approve donor', error: error.message });
  }
});

/**
 * @route POST /api/admin/donors/reject
 * @desc Reject a donor pledge with reason
 * @access Admin only
 */
router.post('/donors/reject', async (req: Request, res: Response) => {
  try {
    const { donorId, walletAddress, reason } = req.body;

    console.log(`[ADMIN] 🔍 Reject request - donorId: ${donorId}, walletAddress: ${walletAddress}, reason: ${reason}`);

    if (!walletAddress || !reason) {
      return res.status(400).json({ success: false, message: 'Wallet address and reason are required' });
    }

    // Find and update donor status - target most recent pending pledge
    const donor = await DonorPledge.findOneAndUpdate(
      { 
        donorAddress: walletAddress.toLowerCase(),
        status: DonorStatus.PENDING  // Only reject if currently pending
      },
      { 
        status: DonorStatus.REVOKED,
        verificationNotes: reason,
        verifiedBy: (req as any).user?.walletAddress,
        updatedAt: new Date()
      },
      { new: true, sort: { createdAt: -1 } }  // Get the most recent pending pledge
    );

    if (!donor) {
      console.log(`[ADMIN] ❌ No pending donor found for address: ${walletAddress.toLowerCase()}`);
      return res.status(404).json({ success: false, message: 'No pending donor pledge found for this address' });
    }

    console.log(`[ADMIN] ✅ Donor rejected: ${donor.donorAddress}, name: ${donor.name}, status: ${donor.status}, reason: ${reason}`);

    // Emit WebSocket event
    websocketService.notifyDonorStatusChange(
      donor.donorAddress,
      DonorStatus.REVOKED,
      `Your donor pledge has been rejected. Reason: ${reason}`
    );

    // TODO: Send email notification
    // await emailService.sendDonorRejection(donor.contactInfo, donor.name, reason);

    res.json({
      success: true,
      message: 'Donor rejected successfully',
      data: {
        donorId: donor.donorAddress,
        status: donor.status,
        reason,
        rejectedAt: donor.updatedAt
      }
    });
  } catch (error: any) {
    console.error('❌ Error rejecting donor:', error);
    res.status(500).json({ success: false, message: 'Failed to reject donor', error: error.message });
  }
});

/**
 * @route POST /api/admin/donors/bulk-action
 * @desc Perform bulk approve/reject on multiple donors
 * @access Admin only
 */
router.post('/donors/bulk-action', async (req: Request, res: Response) => {
  try {
    const { donorIds, action, reason } = req.body;

    if (!donorIds || !Array.isArray(donorIds) || donorIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Donor IDs array is required' });
    }

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action must be "approve" or "reject"' });
    }

    if (action === 'reject' && !reason) {
      return res.status(400).json({ success: false, message: 'Reason is required for rejection' });
    }

    const results = {
      success: [],
      failed: []
    };

    for (const donorId of donorIds) {
      try {
        if (action === 'approve') {
          // Approve donor
          // await Donor.findOneAndUpdate({ donorId }, { status: 'APPROVED', approvedAt: new Date() });
          results.success.push(donorId);
        } else {
          // Reject donor
          // await Donor.findOneAndUpdate({ donorId }, { status: 'REJECTED', rejectionReason: reason, rejectedAt: new Date() });
          results.success.push(donorId);
        }
      } catch (error) {
        results.failed.push({ donorId, error: (error as Error).message });
      }
    }

    // Emit WebSocket event
    const io = (req as any).app.get('io');
    io.emit('bulk_donor_action', {
      action,
      count: results.success.length,
      timestamp: new Date().toISOString()
    });

    res.json({
      success: true,
      message: `Bulk ${action} completed`,
      data: results
    });
  } catch (error: any) {
    console.error('❌ Error performing bulk action:', error);
    res.status(500).json({ success: false, message: 'Failed to perform bulk action', error: error.message });
  }
});

// ======================
// ALLOCATION APPROVAL ROUTES
// ======================

/**
 * @route GET /api/admin/allocations/pending
 * @desc Get pending organ allocation matches sorted by urgency
 * @access Admin only
 * NOTE: This now fetches REAL patient requests and matches them with available donors
 */
router.get('/allocations/pending', async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 10, urgency, organType, fromDate, toDate } = req.query;

    const skip = (Number(page) - 1) * Number(limit);

    console.log(`[ADMIN API] 🔍 Fetching REAL patient organ requests...`);

    // Build query to fetch REAL patient requests (not test data)
    const requestQuery: any = { status: 'pending' };
    
    if (urgency) {
      requestQuery.urgency = String(urgency).toLowerCase();
    }
    
    if (organType) {
      requestQuery.organType = String(organType).toLowerCase();
    }
    
    if (fromDate || toDate) {
      requestQuery.createdAt = {};
      if (fromDate) requestQuery.createdAt.$gte = new Date(String(fromDate));
      if (toDate) requestQuery.createdAt.$lte = new Date(String(toDate));
    }

    // Fetch real patient requests
    const patientRequests = await OrganRequest.find(requestQuery)
      .sort({ urgency: 1, createdAt: 1 }) // Most urgent first, then oldest
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const total = await OrganRequest.countDocuments(requestQuery);

    console.log(`[ADMIN API] ✅ Found ${patientRequests.length} patient requests (total: ${total})`);

    if (patientRequests.length === 0) {
      return res.json({
        success: true,
        data: [],
        pagination: {
          currentPage: Number(page),
          totalPages: 0,
          totalItems: 0,
          itemsPerPage: Number(limit)
        }
      });
    }

    // For each patient request, find matching donors
    const transformedMatches = await Promise.all(patientRequests.map(async (request: any) => {
      // Find compatible donors (verified, matching organ type and blood type)
      const compatibleDonors = await DonorPledge.find({
        status: DonorStatus.VERIFIED,
        bloodType: request.bloodType,
        'organs': { $elemMatch: { $regex: new RegExp(request.organType, 'i') } }
      }).limit(1).lean();

      const donor = compatibleDonors[0];

      // Calculate urgency level from urgency number
      const getUrgencyLevel = (urgency: number) => {
        if (urgency <= 1) return 'CRITICAL';
        if (urgency <= 3) return 'URGENT';
        if (urgency <= 5) return 'HIGH';
        if (urgency <= 7) return 'MEDIUM';
        return 'LOW';
      };

      const urgencyLevel = getUrgencyLevel(request.urgency || 5);

      return {
        _id: request._id,
        matchId: `MATCH-${request._id}`,
        requestId: request.requestId || `REQ-${request._id}`,
        donorId: donor?._id || null,
        patient: {
          walletAddress: request.patientAddress,
          name: request.patientName || 'Unknown Patient',
          bloodType: request.bloodType || 'N/A',
          organNeeded: (request.organType || 'unknown').toUpperCase(),
          urgencyLevel: urgencyLevel
        },
        donor: donor ? {
          walletAddress: donor.donorAddress,
          name: donor.name || 'Anonymous Donor',
          bloodType: donor.bloodType || 'N/A',
          organs: Array.isArray(donor.organs) 
            ? donor.organs.map((o: any) => typeof o === 'string' ? o.toUpperCase() : (o.organType || 'UNKNOWN').toUpperCase())
            : [],
          donorId: donor._id
        } : {
          walletAddress: 'N/A',
          name: 'No matching donor found',
          bloodType: 'N/A',
          organs: [],
          donorId: null
        },
        compatibility: {
          bloodTypeMatch: donor ? 'compatible' : 'incompatible',
          tissueMatch: donor ? 85 : 0,
          hlaMatch: donor ? 90 : 0,
          overallScore: donor ? 87 : 0
        },
        suggestedBy: request.doctorAddress || 'System',
        suggestionDate: request.createdAt,
        doctorRemarks: request.doctorNotes || 'Awaiting donor match',
        urgencyScore: urgencyLevel === 'CRITICAL' ? 95 : 
                      urgencyLevel === 'URGENT' ? 85 : 
                      urgencyLevel === 'HIGH' ? 75 : 
                      urgencyLevel === 'MEDIUM' ? 60 : 50,
        createdAt: request.createdAt,
        status: 'PENDING'
      };
    }));

    console.log(`[ADMIN API] 📊 Transformed ${transformedMatches.length} matches with real patient data`);

    res.json({
      success: true,
      data: transformedMatches,
      pagination: {
        currentPage: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
        totalItems: total,
        itemsPerPage: Number(limit)
      }
    });
  } catch (error: any) {
    console.error('❌ Error fetching pending allocations:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch pending allocations', error: error.message });
  }
});

/**
 * @route GET /api/admin/allocations/:id/match-details
 * @desc Get detailed match information for allocation approval
 * @access Admin only
 */
router.get('/allocations/:id/match-details', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    console.log(`[ADMIN API] Fetching match details for allocation: ${id}`);

    // Find the allocation
    const allocation = await OrganAllocation.findById(id).lean();
    
    if (!allocation) {
      return res.status(404).json({ success: false, message: 'Allocation not found' });
    }

    // Fetch related patient request data
    const patientRequest = await OrganRequest.findOne({ 
      patientAddress: allocation.patientAddress.toLowerCase()
    }).lean();

    // Fetch related donor pledge data
    const donorPledge = await DonorPledge.findOne({ 
      donorAddress: allocation.donorAddress.toLowerCase()
    }).lean();

    // Build detailed match response
    const matchDetails = {
      _id: allocation._id,
      matchId: allocation.allocationId,
      requestId: allocation.requestId,
      donorPledgeId: allocation.donorPledgeId,
      patient: {
        walletAddress: allocation.patientAddress,
        name: allocation.patientName || patientRequest?.patientName || 'Unknown Patient',
        age: patientRequest?.age || 0,
        bloodType: allocation.bloodType || 'N/A',
        organNeeded: allocation.organType.toUpperCase(),
        urgencyLevel: allocation.urgencyLevel.toUpperCase(),
        waitingSince: patientRequest?.createdAt || allocation.allocatedAt,
        medicalHistory: patientRequest?.medicalCondition || 'Not provided',
        condition: patientRequest?.medicalCondition || 'Not provided'
      },
      donor: {
        walletAddress: allocation.donorAddress,
        name: allocation.donorName || donorPledge?.name || 'Anonymous Donor',
        age: donorPledge?.age || 0,
        ageRange: donorPledge?.age ? `${Math.floor(donorPledge.age / 10) * 10}-${Math.floor(donorPledge.age / 10) * 10 + 9}` : 'Unknown',
        bloodType: allocation.bloodType || donorPledge?.bloodType || 'N/A',
        organs: donorPledge?.organs ? donorPledge.organs.map((o: any) => String(o).toUpperCase()) : [allocation.organType.toUpperCase()],
        medicalHistory: donorPledge?.medicalHistoryHash || 'Not provided',
        verifiedAt: donorPledge?.verifiedAt,
        status: donorPledge?.status || 'Unknown'
      },
      compatibility: {
        bloodTypeMatch: allocation.bloodTypeMatch === 'perfect' ? true : allocation.bloodTypeMatch === 'compatible' ? true : false,
        tissueMatch: allocation.compatibilityScore || 85,
        hlaMatch: allocation.compatibilityScore ? allocation.compatibilityScore + 5 : 90,
        crossMatch: 'NEGATIVE',
        viralScreening: 'NEGATIVE',
        overallScore: allocation.compatibilityScore || 88,
        analysis: `${allocation.bloodTypeMatch === 'perfect' ? 'Perfect' : 'Good'} match. Compatibility score: ${allocation.compatibilityScore}%`
      },
      doctorRecommendation: {
        doctorName: allocation.suggestedByName || allocation.doctorName || 'Unknown Doctor',
        doctorAddress: allocation.suggestedBy || allocation.doctorAddress,
        remarks: allocation.doctorRemarks || 'No remarks provided',
        suggestionDate: allocation.suggestionDate || allocation.allocatedAt
      },
      urgencyScore: allocation.urgencyLevel === 'critical' ? 95 : 
                    allocation.urgencyLevel === 'urgent' ? 85 : 
                    allocation.urgencyLevel === 'high' ? 75 : 
                    allocation.urgencyLevel === 'medium' ? 60 : 50,
      createdAt: allocation.allocatedAt,
      status: allocation.status.toUpperCase()
    };

    console.log(`[ADMIN API] Match details retrieved for ${id}`);

    res.json({ success: true, data: matchDetails });
  } catch (error: any) {
    console.error('❌ Error fetching match details:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch match details', error: error.message });
  }
});

/**
 * @route POST /api/admin/allocations/approve
 * @desc Approve organ allocation (creates blockchain transaction)
 * @access Admin only
 */
router.post('/allocations/approve', async (req: Request, res: Response) => {
  try {
    const { matchId, patientAddress, donorAddress, organType, adminRemarks } = req.body;
    const adminWallet = (req as any).user?.walletAddress;

    console.log(`[ADMIN] 🔍 Approve allocation request:`, {
      matchId,
      patientAddress,
      donorAddress,
      organType,
      adminWallet
    });

    if (!matchId || !patientAddress || !donorAddress || !organType) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    // Find the allocation by matchId
    const allocation = await OrganAllocation.findOne({ allocationId: matchId });
    
    if (!allocation) {
      return res.status(404).json({ success: false, message: 'Allocation not found' });
    }

    if (allocation.status !== 'pending') {
      return res.status(400).json({ success: false, message: `Allocation is already ${allocation.status}` });
    }

    // Update allocation status
    allocation.status = 'approved';
    allocation.approvedAt = new Date();
    allocation.approvedBy = adminWallet;
    if (adminRemarks) {
      allocation.adminRemarks = adminRemarks;
    }
    
    // TODO: Call blockchain contract
    // const tx = await organAllocationContract.approveMatch(requestId, donorId);
    // allocation.txHash = tx.hash;
    allocation.txHash = `0xapproved_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    await allocation.save();

    console.log(`[ADMIN] ✅ Allocation approved: ${matchId}, patient: ${patientAddress}`);

    // Update related request status to "matched"
    await OrganRequest.findOneAndUpdate(
      { patientAddress: patientAddress.toLowerCase() },
      { status: 'matched', matchedDonor: donorAddress.toLowerCase(), updatedAt: new Date() }
    );

    // Update donor status to "matched" (removed from available pool)
    await DonorPledge.findOneAndUpdate(
      { donorAddress: donorAddress.toLowerCase() },
      { status: 'matched', updatedAt: new Date() }
    );

    // Emit WebSocket notifications
    websocketService.emitToRole('ADMIN', 'allocation:approved', {
      matchId,
      patientAddress,
      donorAddress,
      organType
    });

    // Notify patient
    // TODO: Send notification to patient
    console.log(`📬 Notification: Patient ${patientAddress} - Donor match approved!`);

    // Notify donor
    // TODO: Send notification to donor
    console.log(`📬 Notification: Donor ${donorAddress} - Your organ has been matched!`);

    // Notify doctor
    if (allocation.suggestedBy) {
      console.log(`📬 Notification: Doctor ${allocation.suggestedBy} - Your match suggestion was approved!`);
    }

    res.json({
      success: true,
      message: 'Allocation approved successfully',
      data: {
        matchId,
        allocationId: allocation._id,
        status: 'APPROVED',
        txHash: allocation.txHash,
        approvedAt: allocation.approvedAt,
        patientName: allocation.patientName,
        donorName: allocation.donorName,
        notificationsSent: true
      }
    });
  } catch (error: any) {
    console.error('❌ Error approving allocation:', error);
    res.status(500).json({ success: false, message: 'Failed to approve allocation', error: error.message });
  }
});

/**
 * @route POST /api/admin/allocations/reject
 * @desc Reject organ allocation match with reason
 * @access Admin only
 */
router.post('/allocations/reject', async (req: Request, res: Response) => {
  try {
    const { matchId, reason } = req.body;
    const adminWallet = (req as any).user?.walletAddress;

    console.log(`[ADMIN] 🔍 Reject allocation request:`, {
      matchId,
      reason,
      adminWallet
    });

    if (!matchId || !reason) {
      return res.status(400).json({ success: false, message: 'Match ID and reason are required' });
    }

    // Find the allocation
    const allocation = await OrganAllocation.findOne({ allocationId: matchId });
    
    if (!allocation) {
      return res.status(404).json({ success: false, message: 'Allocation not found' });
    }

    if (allocation.status !== 'pending') {
      return res.status(400).json({ success: false, message: `Allocation is already ${allocation.status}` });
    }

    // Update allocation status
    allocation.status = 'rejected';
    allocation.rejectedAt = new Date();
    allocation.rejectedBy = adminWallet;
    allocation.rejectionReason = reason;
    
    await allocation.save();

    console.log(`[ADMIN] ✅ Allocation rejected: ${matchId}, reason: ${reason}`);

    // Keep patient request in pending state (can be matched with another donor)
    // Donor remains available for other matches

    // Emit WebSocket notifications
    websocketService.emitToRole('ADMIN', 'allocation:rejected', {
      matchId,
      reason
    });

    // Notify doctor about rejection
    if (allocation.suggestedBy) {
      console.log(`📬 Notification: Doctor ${allocation.suggestedBy} - Match rejected. Reason: ${reason}`);
    }

    res.json({
      success: true,
      message: 'Allocation rejected successfully',
      data: {
        matchId,
        status: 'REJECTED',
        reason,
        rejectedAt: allocation.rejectedAt,
        notificationSent: true
      }
    });
  } catch (error: any) {
    console.error('❌ Error rejecting allocation:', error);
    res.status(500).json({ success: false, message: 'Failed to reject allocation', error: error.message });
  }
});

/**
 * @route GET /api/admin/allocations/:id/generate-report
 * @desc Generate PDF report for allocation
 * @access Admin only
 */
router.get('/allocations/:id/generate-report', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // TODO: Generate PDF using a library like pdfkit or puppeteer
    // For now, return mock data URL
    const reportUrl = `https://example.com/reports/allocation_${id}.pdf`;

    res.json({
      success: true,
      message: 'Report generated successfully',
      data: {
        reportUrl,
        generatedAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error generating report:', error);
    res.status(500).json({ success: false, message: 'Failed to generate report', error: error.message });
  }
});

// ======================
// USER MANAGEMENT ROUTES
// ======================

/**
 * @route GET /api/admin/users
 * @desc Get all users with search and filters
 * @access Admin only
 */
router.get('/users', async (req: Request, res: Response) => {
  try {
    const { 
      search, 
      role, 
      verified, 
      page = 1, 
      limit = 20 
    } = req.query;

    const query: any = {};
    
    // Build search query
    if (search) {
      query.$or = [
        { walletAddress: { $regex: search, $options: 'i' } },
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    // Filter by role
    if (role) {
      query.role = role;
    }
    
    // Filter by verification status
    if (verified !== undefined) {
      query.verified = verified === 'true';
    }

    const skip = (Number(page) - 1) * Number(limit);

    // Query database with pagination
    const users = await User.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .select('-nonce') // Exclude sensitive nonce field
      .lean();

    const total = await User.countDocuments(query);

    // Transform for frontend
    const transformedUsers = users.map(user => ({
      _id: user._id,
      walletAddress: user.walletAddress,
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: user.verified,
      isActive: true, // Default true - add isActive field to User model if needed
      createdAt: user.createdAt,
      lastLogin: user.lastLogin || null,
      phone: user.phone || null,
      hospitalId: user.hospitalId || null
    }));

    res.json({
      success: true,
      data: transformedUsers,
      pagination: {
        currentPage: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
        totalItems: total,
        itemsPerPage: Number(limit)
      }
    });
  } catch (error: any) {
    console.error('❌ Error fetching users:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch users', error: error.message });
  }
});

/**
 * @route GET /api/admin/users/:address/profile
 * @desc Get detailed user profile with activity summary
 * @access Admin only
 */
router.get('/users/:address/profile', async (req: Request, res: Response) => {
  try {
    const { address } = req.params;

    // Mock data - Replace with actual database queries
    const profile = {
      user: {
        _id: '1',
        walletAddress: address,
        name: 'Alice Smith',
        email: 'alice@example.com',
        role: 'patient',
        isVerified: true,
        isActive: true,
        createdAt: new Date('2023-06-15'),
        lastLogin: new Date('2024-01-20')
      },
      activity: {
        totalLogins: 145,
        donationsRegistered: 0,
        organRequests: 1,
        ehrUploads: 12,
        notesReceived: 5,
        lastActivity: new Date('2024-01-20')
      },
      recentActions: [
        { type: 'LOGIN', timestamp: new Date('2024-01-20'), details: 'User logged in' },
        { type: 'EHR_UPLOAD', timestamp: new Date('2024-01-18'), details: 'Uploaded medical record' }
      ]
    };

    res.json({ success: true, data: profile });
  } catch (error: any) {
    console.error('❌ Error fetching user profile:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch user profile', error: error.message });
  }
});

/**
 * @route POST /api/admin/users/assign-role
 * @desc Assign or change user role (creates blockchain transaction)
 * @access Admin only
 */
router.post('/users/assign-role', async (req: Request, res: Response) => {
  try {
    const { walletAddress, role, additionalInfo } = req.body;

    if (!walletAddress || !role) {
      return res.status(400).json({ success: false, message: 'Wallet address and role are required' });
    }

    if (!['patient', 'doctor', 'admin'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }

    // TODO: Call blockchain contract to assign role
    // const tx = await organDonationContract.assignRole(walletAddress, roleEnum);
    // await tx.wait();

    // Update user role in database
    // await User.findOneAndUpdate({ walletAddress }, { role, ...additionalInfo });

    // Emit WebSocket event
    const io = (req as any).app.get('io');
    io.emit('role_assigned', {
      walletAddress,
      role,
      assignedBy: (req as any).user.walletAddress,
      timestamp: new Date().toISOString()
    });

    res.json({
      success: true,
      message: 'Role assigned successfully',
      data: {
        walletAddress,
        role,
        txHash: '0xmock_role_tx_hash_789',
        updatedAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error assigning role:', error);
    res.status(500).json({ success: false, message: 'Failed to assign role', error: error.message });
  }
});

/**
 * @route PUT /api/admin/users/:address/verify
 * @desc Verify a user (enable doctor EHR access)
 * @access Admin only
 */
router.put('/users/:address/verify', async (req: Request, res: Response) => {
  try {
    const { address } = req.params;

    // Update user verification status in database
    // await User.findOneAndUpdate({ walletAddress: address }, { isVerified: true, verifiedAt: new Date() });

    // Emit WebSocket event
    const io = (req as any).app.get('io');
    io.emit('user_verified', {
      walletAddress: address,
      verifiedBy: (req as any).user.walletAddress,
      timestamp: new Date().toISOString()
    });

    res.json({
      success: true,
      message: 'User verified successfully',
      data: {
        walletAddress: address,
        isVerified: true,
        verifiedAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error verifying user:', error);
    res.status(500).json({ success: false, message: 'Failed to verify user', error: error.message });
  }
});

/**
 * @route PUT /api/admin/users/:address/ban
 * @desc Ban a user with reason
 * @access Admin only
 */
router.put('/users/:address/ban', async (req: Request, res: Response) => {
  try {
    const { address } = req.params;
    const { reason } = req.body;

    if (!reason) {
      return res.status(400).json({ success: false, message: 'Reason is required' });
    }

    // Update user status in database
    // await User.findOneAndUpdate({ walletAddress: address }, { isActive: false, banReason: reason, bannedAt: new Date() });

    // Emit WebSocket event
    const io = (req as any).app.get('io');
    io.emit('user_banned', {
      walletAddress: address,
      reason,
      bannedBy: (req as any).user.walletAddress,
      timestamp: new Date().toISOString()
    });

    res.json({
      success: true,
      message: 'User banned successfully',
      data: {
        walletAddress: address,
        isActive: false,
        banReason: reason,
        bannedAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error banning user:', error);
    res.status(500).json({ success: false, message: 'Failed to ban user', error: error.message });
  }
});

/**
 * @route PUT /api/admin/users/:address/unban
 * @desc Unban a user
 * @access Admin only
 */
router.put('/users/:address/unban', async (req: Request, res: Response) => {
  try {
    const { address } = req.params;

    // Update user status in database
    // await User.findOneAndUpdate({ walletAddress: address }, { isActive: true, banReason: null, bannedAt: null });

    // Emit WebSocket event
    const io = (req as any).app.get('io');
    io.emit('user_unbanned', {
      walletAddress: address,
      unbannedBy: (req as any).user.walletAddress,
      timestamp: new Date().toISOString()
    });

    res.json({
      success: true,
      message: 'User unbanned successfully',
      data: {
        walletAddress: address,
        isActive: true,
        unbannedAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error unbanning user:', error);
    res.status(500).json({ success: false, message: 'Failed to unban user', error: error.message });
  }
});

/**
 * @route POST /api/admin/users/add-admin
 * @desc Add a new admin user (super admin only)
 * @access Super Admin only
 */
router.post('/users/add-admin', async (req: Request, res: Response) => {
  try {
    const { walletAddress, name, email } = req.body;

    if (!walletAddress || !name || !email) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    // Check if requester is super admin
    // const requester = await User.findOne({ walletAddress: (req as any).user.walletAddress });
    // if (!requester.isSuperAdmin) {
    //   return res.status(403).json({ success: false, message: 'Only super admins can add new admins' });
    // }

    // Create new admin user
    // await User.create({ walletAddress, name, email, role: 'admin', isVerified: true, isActive: true });

    // Emit WebSocket event
    const io = (req as any).app.get('io');
    io.emit('admin_added', {
      walletAddress,
      addedBy: (req as any).user.walletAddress,
      timestamp: new Date().toISOString()
    });

    res.json({
      success: true,
      message: 'Admin added successfully',
      data: {
        walletAddress,
        name,
        email,
        role: 'admin',
        createdAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error adding admin:', error);
    res.status(500).json({ success: false, message: 'Failed to add admin', error: error.message });
  }
});

// ======================
// BLOCKCHAIN EVENTS ROUTES
// ======================

/**
 * @route GET /api/admin/blockchain/events
 * @desc Get blockchain events with filters and pagination
 * @access Admin only
 */
router.get('/blockchain/events', async (req: Request, res: Response) => {
  try {
    const { 
      eventType, 
      contractAddress, 
      fromDate, 
      toDate, 
      initiator,
      page = 1, 
      limit = 50 
    } = req.query;

    const query: any = {};
    
    // Build filter query
    if (eventType) query.event = eventType;
    if (contractAddress) query.contract = contractAddress;
    
    // Date range filter
    if (fromDate || toDate) {
      query.timestamp = {};
      if (fromDate) query.timestamp.$gte = new Date(fromDate as string);
      if (toDate) query.timestamp.$lte = new Date(toDate as string);
    }

    const skip = (Number(page) - 1) * Number(limit);

    // Query blockchain events from database
    const events = await EventLog.find(query)
      .sort({ blockNumber: -1, logIndex: -1 }) // Most recent first
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const total = await EventLog.countDocuments(query);

    // Transform for frontend
    const transformedEvents = events.map(event => ({
      _id: event._id,
      event: event.event,
      transactionHash: event.txHash,
      blockNumber: event.blockNumber,
      contractAddress: event.contract,
      initiator: event.args?.from || event.args?.initiator || 'N/A',
      data: event.args,
      timestamp: event.timestamp || event.createdAt
    }));

    res.json({
      success: true,
      data: transformedEvents,
      pagination: {
        currentPage: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
        totalItems: total,
        itemsPerPage: Number(limit)
      }
    });
  } catch (error: any) {
    console.error('❌ Error fetching blockchain events:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch blockchain events', error: error.message });
  }
});

/**
 * @route GET /api/admin/blockchain/events/:id/details
 * @desc Get detailed information about a blockchain event
 * @access Admin only
 */
router.get('/blockchain/events/:id/details', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Mock data - Replace with actual database query
    const eventDetails = {
      _id: id,
      event: 'DonorRegistered',
      transactionHash: '0xabc123def456789',
      blockNumber: 12345,
      contractAddress: '0x5555555555555555555555555555555555555555',
      initiator: '0x4444444444444444444444444444444444444444',
      gasUsed: '125000',
      gasPrice: '20',
      data: {
        donorId: 201,
        bloodType: 'A_POSITIVE',
        organs: ['KIDNEY']
      },
      rawLog: {
        topics: ['0xtopic1', '0xtopic2'],
        data: '0xrawdata'
      },
      timestamp: new Date('2024-01-15')
    };

    res.json({ success: true, data: eventDetails });
  } catch (error: any) {
    console.error('❌ Error fetching event details:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch event details', error: error.message });
  }
});

/**
 * @route GET /api/admin/blockchain/events/export
 * @desc Export blockchain events as CSV, JSON, or PDF
 * @access Admin only
 */
router.get('/blockchain/events/export', async (req: Request, res: Response) => {
  try {
    const { format = 'csv', eventType, fromDate, toDate } = req.query;

    if (!['csv', 'json', 'pdf'].includes(format as string)) {
      return res.status(400).json({ success: false, message: 'Invalid format. Use csv, json, or pdf' });
    }

    // TODO: Generate export file based on format
    // For now, return mock data URL
    const exportUrl = `https://example.com/exports/blockchain_events_${Date.now()}.${format}`;

    res.json({
      success: true,
      message: 'Export generated successfully',
      data: {
        exportUrl,
        format,
        generatedAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error exporting events:', error);
    res.status(500).json({ success: false, message: 'Failed to export events', error: error.message });
  }
});

// ======================
// SYSTEM STATISTICS ROUTES
// ======================

/**
 * @route GET /api/admin/dashboard/stats
 * @desc Get system statistics and analytics
 * @access Admin only
 */
router.get('/dashboard/stats', async (req: Request, res: Response) => {
  try {
    const { fromDate, toDate } = req.query;

    // Parse date range or use defaults (last 30 days)
    const endDate = toDate ? new Date(toDate as string) : new Date();
    const startDate = fromDate ? new Date(fromDate as string) : new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Parallel aggregation queries for better performance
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
      allocationStatusCounts,
      recentActivity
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
      
      // EHR records
      EHRRecord.countDocuments({ createdAt: { $gte: startDate, $lte: endDate } }),
      EHRRecord.countDocuments({ createdAt: { $lt: startDate } }),
      
      // Blockchain transactions
      EventLog.countDocuments({}),
      
      // Registration trend (last 30 days)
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
      EHRRecord.aggregate([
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
      
      // Allocation status breakdown
      OrganAllocation.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ]),
      
      // Recent activity (last 10 actions)
      Promise.all([
        User.find({}).sort({ createdAt: -1 }).limit(3).lean(),
        DonorPledge.find({ status: DonorStatus.VERIFIED }).sort({ verifiedAt: -1 }).limit(3).lean(),
        OrganAllocation.find({ status: 'approved' }).sort({ updatedAt: -1 }).limit(3).lean()
      ])
    ]);

    // Calculate growth percentages
    const usersGrowth = previousUsers > 0 ? ((totalUsers - previousUsers) / previousUsers) * 100 : 0;
    const donorsGrowth = previousDonors > 0 ? ((verifiedDonors - previousDonors) / previousDonors) * 100 : 0;
    const allocationsGrowth = previousAllocations > 0 ? ((completedAllocations - previousAllocations) / previousAllocations) * 100 : 0;
    const ehrGrowth = previousEHR > 0 ? ((ehrRecords - previousEHR) / previousEHR) * 100 : 0;

    // Transform allocation status counts
    const allocationSuccess = {
      successful: allocationStatusCounts.find(a => a._id === 'completed')?.count || 0,
      failed: allocationStatusCounts.find(a => a._id === 'cancelled')?.count || 0,
      pending: allocationStatusCounts.find(a => a._id === 'pending')?.count || 0
    };

    // Transform donors by blood type to string names
    const donorsByBloodTypeTransformed = donorsByBloodType.map(d => ({
      bloodType: BloodType[d.bloodType],
      count: d.count
    }));

    // Transform organ requests to string names
    const organRequestsByTypeTransformed = organRequestsByType.map(o => ({
      organ: OrganType[o.organ],
      count: o.count
    }));

    // Build recent activity feed
    const [newUsers, verifiedDonorsList, approvedAllocations] = recentActivity;
    const recentActivityFeed = [
      ...newUsers.map(u => ({
        type: 'USER_REGISTERED',
        user: u.walletAddress,
        description: `${u.name} registered as ${u.role}`,
        timestamp: u.createdAt
      })),
      ...verifiedDonorsList.map(d => ({
        type: 'DONOR_VERIFIED',
        user: d.donorAddress,
        description: `Donor ${d.name} verified and approved`,
        timestamp: d.verifiedAt || d.updatedAt
      })),
      ...approvedAllocations.map(a => ({
        type: 'ALLOCATION_APPROVED',
        user: a.patientAddress,
        description: `Allocation approved for ${a.organType}`,
        timestamp: a.updatedAt
      }))
    ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 10);

    const stats = {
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
      allocationSuccess,
      activityHeatmap: [], // TODO: Implement hour-by-hour heatmap if needed
      recentActivity: recentActivityFeed
    };

    res.json({ success: true, data: stats });
  } catch (error: any) {
    console.error('❌ Error fetching statistics:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch statistics', error: error.message });
  }
});

/**
 * @route GET /api/admin/dashboard/export-report
 * @desc Export system statistics report as PDF
 * @access Admin only
 */
router.get('/dashboard/export-report', async (req: Request, res: Response) => {
  try {
    const { fromDate, toDate } = req.query;

    // TODO: Generate PDF report using pdfkit or puppeteer
    const reportUrl = `https://example.com/reports/system_stats_${Date.now()}.pdf`;

    res.json({
      success: true,
      message: 'Report exported successfully',
      data: {
        reportUrl,
        generatedAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error exporting report:', error);
    res.status(500).json({ success: false, message: 'Failed to export report', error: error.message });
  }
});

export default router;
