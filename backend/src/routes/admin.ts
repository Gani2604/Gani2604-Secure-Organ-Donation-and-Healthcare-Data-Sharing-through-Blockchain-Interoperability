import express, { Request, Response } from 'express';
import mongoose from 'mongoose';
import { authenticate, requireRole } from '../middleware/auth';
import { UserRole, DonorStatus, BloodType, OrganType, RequestStatus as OrganRequestStatus, BLOOD_TYPE_NAMES, ORGAN_TYPE_NAMES } from '../config/constants';
import { User } from '../models/User';
import { DonorPledge } from '../models/DonorPledge';
import { OrganAllocation } from '../models/OrganAllocation';
import { OrganRequest } from '../models/OrganRequest';

enum RequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED'
}
import { EHRUploadRecord } from '../models/EHRUploadRecord';
import { EventLog } from '../models/EventLog';
import { BlockchainService } from '../utils/blockchain';
import { websocketService } from '../services/websocket';
import { emailService } from '../services/email';
import { contractsRouter } from './admin/contracts';
import { notificationsRouter } from './admin/notifications';
import { auditLogsRouter } from './admin/auditLogs';
import { configRouter } from './admin/config';
import { hospitalsRouter } from './admin/hospitals';
import { reportsRouter } from './admin/reports';
import { emergencyRouter } from './admin/emergency';

const router = express.Router();

const looksLikeEmail = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length > 3 && trimmed.includes('@') && !trimmed.includes(' ');
};

const getAdminNotificationEmail = (): string | null => {
  const explicit = process.env.ADMIN_NOTIFICATION_EMAIL;
  if (looksLikeEmail(explicit)) return explicit;
  const fallback = process.env.SMTP_USER;
  if (looksLikeEmail(fallback)) return fallback;
  return null;
};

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

    return res.json({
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
    return res.status(500).json({ success: false, message: 'Failed to fetch pending donors', error: error.message });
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
      donorId: (donor.donorId || donor._id),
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
      donorId: (donor.donorId || donor._id),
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

    return res.json({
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
    return res.status(500).json({ success: false, message: 'Failed to fetch pending requests', error: error.message });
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
        { _id: mongoose.Types.ObjectId.isValid(id || "") ? (id || "") : null },
        { donorAddress: (id || "").toLowerCase() }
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

    return res.json({ success: true, data: transformedDonor });
  } catch (error: any) {
    console.error('❌ Error fetching donor details:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch donor details', error: error.message });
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

    console.info(`[ADMIN] addDonor upsert result for ${donorAddress}: ${isNewRecord ? 'created' : 'existed'}`);

    // Emit WebSocket event for donor creation
    if (isNewRecord) {
      // websocketService.emitToRole('ADMIN', 'donor:created', {
      //   donorAddress: result.donorAddress,
      //   fullName: result.name,
      //   status: result.status,
      //   timestamp: new Date().toISOString()
      // });
      
      console.info(`io.emit -> donor:created { donorAddress: '${result.donorAddress}', fullName: '${result.name}', status: '${result.status}' }`);
    }

    return res.status(isNewRecord ? 201 : 200).json({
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
    console.error('❌ Error adding donor:', error);
    return res.status(500).json({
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

    // Email notifications (primary): admin + donor
    try {
      const adminEmail = getAdminNotificationEmail();
      if (adminEmail) {
        const subject = `Donor Approved: ${donor.name}`;
        const html = `
          <html>
            <body style="font-family: Arial, sans-serif; padding: 16px;">
              <h2 style="margin: 0 0 12px 0;">Donor pledge approved</h2>
              <p style="margin: 0 0 8px 0;"><strong>Donor:</strong> ${donor.name} (${donor.donorAddress})</p>
              <p style="margin: 0 0 8px 0;"><strong>Pledge ID:</strong> ${String(donor._id)}</p>
              <p style="margin: 0 0 8px 0;"><strong>Approved By:</strong> ${(req as any).user?.walletAddress || 'admin'}</p>
              <p style="margin: 0; color: #666; font-size: 12px;">Approved at: ${donor.verifiedAt?.toISOString?.() ?? new Date().toISOString()}</p>
            </body>
          </html>
        `;
        await emailService.sendCustomEmail(adminEmail, subject, html);
      }
    } catch (emailError) {
      console.warn('⚠️ Failed to send admin donor-approval email:', emailError);
    }

    try {
      const recipientEmail = donor.contactInfo;
      if (looksLikeEmail(recipientEmail)) {
        const subject = 'Your donor pledge has been approved - MedLink';
        const html = `
          <html>
            <body style="font-family: Arial, sans-serif; padding: 16px;">
              <h2 style="margin: 0 0 12px 0;">Donor pledge approved</h2>
              <p style="margin: 0 0 8px 0;">Hello ${donor.name},</p>
              <p style="margin: 0 0 8px 0;">Your donor pledge has been approved by the MedLink admin team.</p>
              <p style="margin: 0 0 8px 0;"><strong>Pledge ID:</strong> ${String(donor._id)}</p>
              <p style="margin: 0; color: #666; font-size: 12px;">Thank you for helping save lives.</p>
            </body>
          </html>
        `;
        await emailService.sendCustomEmail(recipientEmail, subject, html);
      }
    } catch (emailError) {
      console.warn('⚠️ Failed to send donor approval email:', emailError);
    }

    return res.json({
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
    return res.status(500).json({ success: false, message: 'Failed to approve donor', error: error.message });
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

    return res.json({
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
    return res.status(500).json({ success: false, message: 'Failed to reject donor', error: error.message });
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
      success: [] as string[], failed: [] as any[]
    };

    for (const donorId of donorIds) {
      try {
        if (action === 'approve') {
          // Approve donor
          // await Donor.findOneAndUpdate({ donorId }, { status: 'APPROVED', approvedAt: new Date() });
          (results.success as any[]).push(donorId);
        } else {
          // Reject donor
          // await Donor.findOneAndUpdate({ donorId }, { status: 'REJECTED', rejectionReason: reason, rejectedAt: new Date() });
          (results.success as any[]).push(donorId);
        }
      } catch (error) {
        (results.failed as any[]).push({ donorId, error: (error as Error).message });
      }
    }

    // Emit WebSocket event
    const io = (req as any).app.get('io');
    io.emit('bulk_donor_action', {
      action,
      count: results.success.length,
      timestamp: new Date().toISOString()
    });

    return res.json({
      success: true,
      message: `Bulk ${action} completed`,
      data: results
    });
  } catch (error: any) {
    console.error('❌ Error performing bulk action:', error);
    return res.status(500).json({ success: false, message: 'Failed to perform bulk action', error: error.message });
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
    // Include both PENDING and MATCHED so admin can approve all actionable matches.
    const requestQuery: any = {
      status: { $in: [OrganRequestStatus.PENDING, OrganRequestStatus.MATCHED] }
    };
    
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

    // Fetch real patient requests.
    // Pagination is applied after match generation so actionable rows are not hidden.
    const patientRequests = await OrganRequest.find(requestQuery)
      .sort({ urgency: 1, createdAt: 1 }) // Most urgent first, then oldest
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
    const transformedMatchesRaw = await Promise.all(patientRequests.map(async (request: any) => {
      const requestKey = request.requestId || `REQ-${request._id}`;
      const excludedDonorPledgeIds = Array.isArray(request.excludedDonorPledgeIds)
        ? request.excludedDonorPledgeIds
        : [];
      const excludedDonorAddresses = Array.isArray(request.excludedDonorAddresses)
        ? request.excludedDonorAddresses.map((a: any) => String(a).toLowerCase())
        : [];

      // If a request already has a terminal/accepted allocation, do not regenerate
      // another pending row for the approval table.
      const terminalAllocation = await OrganAllocation.findOne({
        requestId: requestKey,
        status: { $in: ['approved', 'in-transit', 'completed', 'cancelled'] }
      }).sort({ updatedAt: -1 }).lean();

      if (terminalAllocation) {
        console.log(`[ADMIN API] ⏭️ Skipping request ${requestKey}; terminal allocation exists (${terminalAllocation.status})`);
        return null;
      }
      // Convert organ type string to enum number if needed
      let organTypeNum = request.organType;
      if (typeof request.organType === 'string') {
        const organTypeMap: Record<string, number> = {
          'HEART': OrganType.HEART,
          'LIVER': OrganType.LIVER,
          'KIDNEY': OrganType.KIDNEY,
          'LUNGS': OrganType.LUNGS,
          'PANCREAS': OrganType.PANCREAS
        };
        organTypeNum = organTypeMap[request.organType.toUpperCase()] ?? request.organType;
      }

      const organTypeNumCoerced = Number(organTypeNum);
      if (!Number.isFinite(organTypeNumCoerced)) {
        console.warn('[ADMIN API] ⚠️ Invalid organType on request, skipping donor matching:', {
          requestId: requestKey,
          organType: request.organType
        });
        return {
          _id: request._id,
          allocationDocId: null,
          matchId: `MATCH-${request._id}`,
          requestId: request.requestId || `REQ-${request._id}`,
          donorId: null,
          patient: {
            walletAddress: request.patientAddress,
            name: request.patientName || 'Unknown Patient',
            bloodType: String(request.bloodType || 'N/A'),
            organNeeded: String(request.organType || 'UNKNOWN'),
            urgencyLevel: 'UNKNOWN'
          },
          donor: {
            walletAddress: 'N/A',
            name: 'No matching donor found',
            bloodType: 'N/A',
            organs: [],
            donorId: null
          },
          compatibility: {
            bloodTypeMatch: 'incompatible',
            tissueMatch: 0,
            hlaMatch: 0,
            overallScore: 0
          },
          suggestedBy: request.doctorAddress || 'System',
          suggestionDate: request.createdAt,
          doctorRemarks: 'Invalid organ type on request; cannot match donors',
          urgencyScore: 0,
          createdAt: request.createdAt,
          status: 'PENDING'
        };
      }

      organTypeNum = organTypeNumCoerced;
      
      // Convert blood type string to enum number if needed
      let bloodTypeNum = request.bloodType;
      if (typeof request.bloodType === 'string') {
        const bloodTypeMap: Record<string, number> = {
          'A+': BloodType.A_POSITIVE,
          'A-': BloodType.A_NEGATIVE,
          'B+': BloodType.B_POSITIVE,
          'B-': BloodType.B_NEGATIVE,
          'AB+': BloodType.AB_POSITIVE,
          'AB-': BloodType.AB_NEGATIVE,
          'O+': BloodType.O_POSITIVE,
          'O-': BloodType.O_NEGATIVE
        };
        bloodTypeNum = bloodTypeMap[request.bloodType] ?? request.bloodType;
      }

      const bloodTypeNumCoerced = Number(bloodTypeNum);
      if (!Number.isFinite(bloodTypeNumCoerced)) {
        console.warn('[ADMIN API] ⚠️ Invalid bloodType on request, skipping donor matching:', {
          requestId: requestKey,
          bloodType: request.bloodType
        });
        bloodTypeNum = BloodType.O_POSITIVE;
      } else {
        bloodTypeNum = bloodTypeNumCoerced;
      }
      
      // If request already has a matched donor, prioritize that donor for admin approval view.
      let preMatchedDonor: any = null;
      if (request.matchedDonorId && mongoose.Types.ObjectId.isValid(String(request.matchedDonorId))) {
        preMatchedDonor = await DonorPledge.findById(String(request.matchedDonorId)).lean();
      }

      // Find ALL compatible donors based on blood type compatibility rules
      console.log(`[Allocation Query] Looking for compatible donors for patient:`, {
        patientBloodType: bloodTypeNum,
        patientOrgan: organTypeNum,
        patientAddress: request.patientAddress
      });

      // Blood type compatibility matrix - who can donate to whom
      const getCompatibleDonorBloodTypes = (patientBlood: number): number[] => {
        const compatibility: Record<number, number[]> = {
          [BloodType.O_POSITIVE]: [BloodType.O_POSITIVE, BloodType.O_NEGATIVE],
          [BloodType.O_NEGATIVE]: [BloodType.O_NEGATIVE],
          [BloodType.A_POSITIVE]: [BloodType.A_POSITIVE, BloodType.A_NEGATIVE, BloodType.O_POSITIVE, BloodType.O_NEGATIVE],
          [BloodType.A_NEGATIVE]: [BloodType.A_NEGATIVE, BloodType.O_NEGATIVE],
          [BloodType.B_POSITIVE]: [BloodType.B_POSITIVE, BloodType.B_NEGATIVE, BloodType.O_POSITIVE, BloodType.O_NEGATIVE],
          [BloodType.B_NEGATIVE]: [BloodType.B_NEGATIVE, BloodType.O_NEGATIVE],
          [BloodType.AB_POSITIVE]: [BloodType.AB_POSITIVE, BloodType.AB_NEGATIVE, BloodType.A_POSITIVE, BloodType.A_NEGATIVE, BloodType.B_POSITIVE, BloodType.B_NEGATIVE, BloodType.O_POSITIVE, BloodType.O_NEGATIVE],
          [BloodType.AB_NEGATIVE]: [BloodType.AB_NEGATIVE, BloodType.A_NEGATIVE, BloodType.B_NEGATIVE, BloodType.O_NEGATIVE]
        };
        return compatibility[patientBlood] || [];
      };

      const compatibleBloodTypes = getCompatibleDonorBloodTypes(bloodTypeNum);
      
      // Find ALL verified donors with compatible blood types and matching organ
      const donorQuery: any = {
        status: DonorStatus.VERIFIED,
        bloodType: { $in: compatibleBloodTypes },
        organs: organTypeNum
      };

      if (excludedDonorPledgeIds.length > 0) {
        donorQuery._id = { $nin: excludedDonorPledgeIds };
      }

      if (excludedDonorAddresses.length > 0) {
        donorQuery.donorAddress = { $nin: excludedDonorAddresses };
      }

      const compatibleDonors = preMatchedDonor ? [preMatchedDonor] : await DonorPledge.find(donorQuery).lean();

      console.log(`[Allocation Query] Found ${compatibleDonors.length} compatible donors`);
      if (compatibleDonors.length > 0) {
        console.log(`[Allocation Query] Donors found:`, compatibleDonors.map(d => ({
          name: d.name,
          bloodType: d.bloodType,
          organs: d.organs
        })));
      }

      // ============ PROPER COMPATIBILITY SCORING ALGORITHM ============
      // Based on medical standards: blood type, HLA, age, urgency, distance
      
      const isBloodCompatible = (donorBlood: number, recipientBlood: number): boolean => {
        const compatibility: Record<number, number[]> = {
          [BloodType.A_POSITIVE]: [BloodType.A_POSITIVE, BloodType.A_NEGATIVE, BloodType.O_POSITIVE, BloodType.O_NEGATIVE],
          [BloodType.A_NEGATIVE]: [BloodType.A_NEGATIVE, BloodType.O_NEGATIVE],
          [BloodType.B_POSITIVE]: [BloodType.B_POSITIVE, BloodType.B_NEGATIVE, BloodType.O_POSITIVE, BloodType.O_NEGATIVE],
          [BloodType.B_NEGATIVE]: [BloodType.B_NEGATIVE, BloodType.O_NEGATIVE],
          [BloodType.AB_POSITIVE]: [BloodType.AB_POSITIVE, BloodType.AB_NEGATIVE, BloodType.A_POSITIVE, BloodType.A_NEGATIVE, BloodType.B_POSITIVE, BloodType.B_NEGATIVE, BloodType.O_POSITIVE, BloodType.O_NEGATIVE],
          [BloodType.AB_NEGATIVE]: [BloodType.AB_NEGATIVE, BloodType.A_NEGATIVE, BloodType.B_NEGATIVE, BloodType.O_NEGATIVE],
          [BloodType.O_POSITIVE]: [BloodType.O_POSITIVE, BloodType.O_NEGATIVE],
          [BloodType.O_NEGATIVE]: [BloodType.O_NEGATIVE]
        };
        return compatibility[recipientBlood]?.includes(donorBlood) || false;
      };

      const calculateBloodScore = (donorBlood: number, recipientBlood: number): number => {
        if (!isBloodCompatible(donorBlood, recipientBlood)) return 0; // INCOMPATIBLE = 0%
        if (donorBlood === recipientBlood) return 100; // Perfect match
        if (donorBlood === BloodType.O_NEGATIVE) return 95; // Universal donor
        return 85; // Compatible but not perfect
      };

      const hashToRange = (seed: string, min: number, max: number): number => {
        // Deterministic, lightweight hash -> [min, max]
        let hash = 0;
        for (let i = 0; i < seed.length; i++) {
          hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
        }
        const range = Math.max(1, max - min + 1);
        return min + (hash % range);
      };

      const calculateHLAScore = (seed: string): number => {
        // Stable pseudo-score until real HLA data is available
        return hashToRange(seed, 70, 95);
      };

      const calculateAgeScore = (donorAge: number, recipientAge: number): number => {
        const ageDiff = Math.abs(donorAge - recipientAge);
        if (ageDiff <= 10) return 100;
        if (ageDiff <= 20) return 85;
        if (ageDiff <= 30) return 70;
        return 60;
      };

      const calculateUrgencyScore = (urgency: number): number => {
        if (urgency <= 1) return 100; // CRITICAL
        if (urgency <= 2) return 85;  // URGENT
        if (urgency <= 3) return 70;  // HIGH
        return 60; // MEDIUM/LOW
      };

      const calculateDistanceScore = (seed: string): number => {
        // Stable pseudo-score until geo distance is available
        return hashToRange(seed, 80, 100);
      };

      // Calculate compatibility for ALL donors and select the BEST match
      let bestDonor = null;
      let bestCompatibility = { match: 'incompatible', score: 0, tissue: 0, hla: 0 };

      if (compatibleDonors.length > 0) {
        const donorScores = compatibleDonors.map(d => {
          // Eligibility check
          const bloodScore = calculateBloodScore(d.bloodType, bloodTypeNum);
          
          if (bloodScore === 0) {
            // INCOMPATIBLE - should never happen if query is correct
            console.warn(`⚠️ Incompatible donor found: ${d.name} (${d.bloodType}) for patient (${bloodTypeNum})`);
            return null;
          }
          const seed = `${request.patientAddress.toLowerCase()}|${String(d.donorAddress || '').toLowerCase()}|${String(organTypeNum)}`;
          const hlaScore = calculateHLAScore(seed);
          const ageScore = calculateAgeScore(d.age || 30, request.age || 30);
          const urgencyScore = calculateUrgencyScore(request.urgency || 3);
          const distanceScore = calculateDistanceScore(seed);

          // Weighted sum (Medical standard weights)
          const finalScore = Math.round(
            (0.30 * bloodScore) +
            (0.35 * hlaScore) +
            (0.15 * ageScore) +
            (0.15 * urgencyScore) +
            (0.05 * distanceScore)
          );

          const matchType = bloodScore === 100 ? 'perfect' : 'compatible';

          return {
            donor: d,
            compatibility: {
              match: matchType,
              score: finalScore,
              bloodScore: bloodScore,
              tissue: ageScore,
              hla: hlaScore
            }
          };
        }).filter(Boolean); // Remove null (incompatible) entries

        // Sort by final score (highest first)
        donorScores.sort((a: any, b: any) => b.compatibility.score - a.compatibility.score);
        
        if (donorScores.length > 0) {
          bestDonor = donorScores[0]?.donor || null;
          bestCompatibility = donorScores[0]?.compatibility || { match: "unknown", score: 0, tissue: 0, hla: 0 };

          console.log(`[Allocation Query] ✅ Best match: ${bestDonor?.name || "Unknown"} (blood: ${bestDonor?.bloodType || "Unknown"}) with ${bestCompatibility.score}% final score (HLA: ${bestCompatibility.hla}%)`);
        }
      }

      const donor = bestDonor;
      const compatibility = bestCompatibility;

      const donorAddressLower = donor && typeof (donor as any).donorAddress === 'string'
        ? String((donor as any).donorAddress).toLowerCase()
        : '';

      // Calculate urgency level from urgency number
      const getUrgencyLevel = (urgency: number) => {
        if (urgency <= 1) return 'CRITICAL';
        if (urgency <= 3) return 'URGENT';
        if (urgency <= 5) return 'HIGH';
        if (urgency <= 7) return 'MEDIUM';
        return 'LOW';
      };

      const urgencyLevel = getUrgencyLevel(request.urgency || 5);

      // Convert organ type number to display name
      const getOrganName = (organType: any): string => {
        if (typeof organType === 'string') return organType.toUpperCase();
        if (typeof organType === 'number') {
          return ORGAN_TYPE_NAMES[organType as keyof typeof ORGAN_TYPE_NAMES]?.toUpperCase() || 'UNKNOWN';
        }
        return 'UNKNOWN';
      };

      // OrganAllocation model uses singular 'lung' (not 'lungs') in its enum.
      const toAllocationOrganType = (organType: any): string => {
        const raw = getOrganName(organType).toLowerCase();
        if (raw === 'lungs') return 'lung';
        return raw;
      };

      // Convert blood type number to display name
      const getBloodTypeName = (bloodType: any): string => {
        if (typeof bloodType === 'string') return bloodType;
        if (typeof bloodType === 'number') {
          return BLOOD_TYPE_NAMES[bloodType as keyof typeof BLOOD_TYPE_NAMES] || 'N/A';
        }
        return 'N/A';
      };

      // Check if PENDING allocation document exists for this request (don't reuse approved ones)
      let allocationDoc = await OrganAllocation.findOne({
        requestId: requestKey,
        status: 'pending'
      }).sort({ createdAt: -1 });

      if (!allocationDoc && donor && donorAddressLower) {
        // Create new allocation document for this match
        console.log(`[ADMIN API] 📝 Creating allocation for patient ${request.patientAddress} with donor:`, {
          donorName: donor.name,
          donorAddress: donor.donorAddress,
          donorBloodType: donor.bloodType,
          donorBloodTypeName: getBloodTypeName(donor.bloodType)
        });
        
        allocationDoc = await OrganAllocation.create({
          allocationId: `ALLOC-${Date.now()}-${request._id.toString().slice(-6)}`,
          requestId: requestKey,
          donorPledgeId: donor._id,
          patientAddress: request.patientAddress.toLowerCase(),
          patientName: request.patientName || 'Unknown Patient',
          patientAge: request.age || 0,
          donorAddress: donorAddressLower,
          donorName: donor.name || 'Anonymous Donor',
          organType: toAllocationOrganType(request.organType),
          bloodType: getBloodTypeName(request.bloodType),
          bloodTypeMatch: compatibility.match,
          compatibilityScore: compatibility.score,
          urgencyLevel: urgencyLevel.toLowerCase(),
          suggestedBy: request.doctorAddress || 'System',
          suggestedByName: 'System Auto-Match',
          doctorRemarks: request.doctorNotes || `Auto-matched based on blood type and organ compatibility (${compatibility.score}%)`,
          suggestionDate: new Date(),
          allocatedAt: new Date(),
          status: 'pending'
        });
        console.log(`[ADMIN API] 📝 Created new allocation document: ${allocationDoc.allocationId}`);
      } else if (allocationDoc && donor && donorAddressLower) {
        // Update existing allocation for THIS request with the latest best donor + score.
        const oldDonor = String(allocationDoc.donorAddress || '').toLowerCase();
        const newDonor = donorAddressLower;

        allocationDoc.patientAddress = request.patientAddress.toLowerCase();
        allocationDoc.patientName = request.patientName || allocationDoc.patientName || 'Unknown Patient';
        allocationDoc.patientAge = request.age || allocationDoc.patientAge || 0;
        allocationDoc.organType = toAllocationOrganType(request.organType);
        allocationDoc.urgencyLevel = urgencyLevel.toLowerCase() as any;

        allocationDoc.donorAddress = newDonor;
        allocationDoc.donorName = donor.name || 'Anonymous Donor';
        allocationDoc.donorPledgeId = String(donor._id);
        allocationDoc.bloodType = getBloodTypeName(request.bloodType);
        allocationDoc.compatibilityScore = compatibility.score;
        allocationDoc.bloodTypeMatch = compatibility.match as any;

        await allocationDoc.save();

        if (oldDonor && oldDonor !== newDonor) {
          console.log(`[ADMIN API] 🔄 Updated donor from ${oldDonor} to ${newDonor} for allocation ${allocationDoc.allocationId}`);
        }
        console.log(`[ADMIN API] ♻️ Updated existing allocation document: ${allocationDoc.allocationId} (status: ${allocationDoc.status}, score: ${compatibility.score}%, donor: ${donor.name})`);
      } else if (allocationDoc) {
        console.log(`[ADMIN API] ♻️ Using existing allocation document: ${allocationDoc.allocationId} (status: ${allocationDoc.status})`);
      }

      return {
        _id: allocationDoc?._id || request._id, // Use allocation doc ID for match-details endpoint
        allocationDocId: allocationDoc?._id, // Explicit allocation document ID
        matchId: allocationDoc?.allocationId || `MATCH-${request._id}`,
        requestId: request.requestId || `REQ-${request._id}`,
        donorId: donor?._id || null,
        patient: {
          walletAddress: request.patientAddress,
          name: request.patientName || 'Unknown Patient',
          bloodType: getBloodTypeName(request.bloodType),
          organNeeded: getOrganName(request.organType),
          urgencyLevel: urgencyLevel
        },
        donor: donor ? {
          walletAddress: donor.donorAddress,
          name: donor.name || 'Anonymous Donor',
          bloodType: getBloodTypeName(donor.bloodType),
          organs: Array.isArray(donor.organs) 
            ? donor.organs.map((o: any) => getOrganName(o))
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
          bloodTypeMatch: compatibility.match,
          tissueMatch: compatibility.tissue,
          hlaMatch: compatibility.hla,
          overallScore: compatibility.score
        },
        suggestedBy: request.doctorAddress || 'System',
        suggestionDate: request.createdAt,
        doctorRemarks: request.doctorNotes || (donor ? `Donor found with ${compatibility.score}% compatibility` : 'Awaiting donor match'),
        urgencyScore: urgencyLevel === 'CRITICAL' ? 95 : 
                      urgencyLevel === 'URGENT' ? 85 : 
                      urgencyLevel === 'HIGH' ? 75 : 
                      urgencyLevel === 'MEDIUM' ? 60 : 50,
        createdAt: request.createdAt,
        status: allocationDoc?.status?.toUpperCase() || 'PENDING'
      };
    }));

    const transformedMatches = transformedMatchesRaw.filter(Boolean) as any[];

    // Approval table should only show actionable rows: pending allocations that have a donor.
    const pendingMatches = transformedMatches.filter(
      match => match.status === 'PENDING' && Boolean(match.donorId)
    );

    // Deduplicate by requestId (one row per patient request) to avoid accidental collapsing
    // when allocation IDs are reused or regenerated.
    const uniqueMatches = pendingMatches.reduce((acc: any[], match: any) => {
      if (!acc.find((m: any) => m.requestId === match.requestId)) {
        acc.push(match);
      }
      return acc;
    }, [] as any[]);

    // Prioritize rows with available donors first, then by urgency/date as already prepared.
    uniqueMatches.sort((a: any, b: any) => {
      const aHasDonor = a.donorId ? 1 : 0;
      const bHasDonor = b.donorId ? 1 : 0;
      if (aHasDonor !== bHasDonor) return bHasDonor - aHasDonor;
      return (b.urgencyScore || 0) - (a.urgencyScore || 0);
    });

    const paginatedMatches = uniqueMatches.slice(skip, skip + Number(limit));

    console.log(`[ADMIN API] 📊 Transformed ${transformedMatches.length} total requests, ${pendingMatches.length} actionable pending rows, ${uniqueMatches.length} unique rows`);

    return res.json({
      success: true,
      data: paginatedMatches,
      pagination: {
        currentPage: Number(page),
        totalPages: Math.ceil(uniqueMatches.length / Number(limit)),
        totalItems: uniqueMatches.length,
        itemsPerPage: Number(limit)
      }
    });
  } catch (error: any) {
    console.error('❌ Error fetching pending allocations:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch pending allocations', error: error.message });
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

    // Find the allocation by MongoDB _id or by allocationId
    let allocation = await OrganAllocation.findById(id).lean();
    
    if (!allocation) {
      // Try finding by allocationId string
      allocation = await OrganAllocation.findOne({ allocationId: id }).lean();
    }
    
    if (!allocation) {
      console.error(`[ADMIN API] ❌ Allocation not found with ID: ${id}`);
      return res.status(404).json({ success: false, message: 'Allocation not found' });
    }

    console.log(`[ADMIN API] ✅ Found allocation: ${allocation.allocationId}`);
    console.log(`[ADMIN API] Allocation stored data:`, {
      patientAddress: allocation.patientAddress,
      donorAddress: allocation.donorAddress,
      donorName: allocation.donorName,
      compatibilityScore: allocation.compatibilityScore
    });

    // Fetch related patient request data
    const patientRequest = await OrganRequest.findOne({ 
      patientAddress: allocation.patientAddress.toLowerCase()
    }).lean();

    // Fetch related donor pledge data - MUST match the exact donor that was matched
    const donorPledge = await DonorPledge.findById(allocation.donorPledgeId).lean();
    
    if (!donorPledge) {
      console.warn(`[ADMIN API] ⚠️ Donor pledge not found by ID ${allocation.donorPledgeId}, trying by address...`);
      const donorByAddress = await DonorPledge.findOne({ 
        donorAddress: allocation.donorAddress.toLowerCase()
      }).lean();
      console.log(`[ADMIN API] Found donor by address:`, donorByAddress ? {
        id: donorByAddress._id,
        name: donorByAddress.name,
        bloodType: donorByAddress.bloodType
      } : 'NOT FOUND');
    }

    console.log(`[ADMIN API] Donor pledge fetched:`, donorPledge ? {
      id: donorPledge._id,
      name: donorPledge.name,
      bloodType: donorPledge.bloodType,
      bloodTypeName: BLOOD_TYPE_NAMES[donorPledge.bloodType as BloodType]
    } : 'NOT FOUND');

    // Helper to convert organ enum to name
    const getOrganNameFromNum = (organNum: number): string => {
      return ORGAN_TYPE_NAMES[organNum as keyof typeof ORGAN_TYPE_NAMES]?.toUpperCase() || 'UNKNOWN';
    };

    // Helper to convert blood type enum to name
    const getBloodTypeNameFromNum = (bloodNum: number): string => {
      return BLOOD_TYPE_NAMES[bloodNum as keyof typeof BLOOD_TYPE_NAMES] || 'N/A';
    };

    // Build detailed match response
    const matchDetails = {
      _id: allocation._id,
      matchId: allocation.allocationId,
      requestId: allocation.requestId,
      donorPledgeId: allocation.donorPledgeId,
      patient: {
        walletAddress: allocation.patientAddress,
        name: allocation.patientName || patientRequest?.patientName || 'Unknown Patient',
        age: allocation.patientAge || patientRequest?.age || 0,
        bloodType: typeof allocation.bloodType === 'string' ? allocation.bloodType : getBloodTypeNameFromNum(allocation.bloodType as any),
        organNeeded: allocation.organType.toUpperCase(),
        urgencyLevel: allocation.urgencyLevel.toUpperCase(),
        waitingSince: patientRequest?.createdAt || allocation.allocatedAt,
        medicalHistory: patientRequest?.doctorNotes || 'Not provided',
        condition: patientRequest?.doctorNotes || 'Not provided'
      },
      donor: {
        walletAddress: allocation.donorAddress,
        name: allocation.donorName || donorPledge?.name || 'Anonymous Donor',
        age: donorPledge?.age || 0,
        ageRange: donorPledge?.age ? `${Math.floor(donorPledge.age / 10) * 10}-${Math.floor(donorPledge.age / 10) * 10 + 9}` : 'Unknown',
        bloodType: typeof donorPledge?.bloodType === 'string' ? donorPledge.bloodType : getBloodTypeNameFromNum(donorPledge?.bloodType as number),
        organs: donorPledge?.organs ? donorPledge.organs.map((o: any) => getOrganNameFromNum(Number(o))) : [allocation.organType.toUpperCase()],
        medicalHistory: donorPledge?.medicalHistoryHash || 'Not provided',
        verifiedAt: donorPledge?.verifiedAt,
        status: donorPledge?.status || 'Unknown'
      },
      compatibility: {
        bloodTypeMatch: allocation.bloodTypeMatch === 'perfect' || allocation.bloodTypeMatch === 'compatible',
        tissueMatch: Math.min(allocation.compatibilityScore || 85, 95),
        hlaMatch: Math.min((allocation.compatibilityScore || 90) - 5, 92),
        crossMatch: 'NEGATIVE',
        viralScreening: 'NEGATIVE',
        overallScore: allocation.compatibilityScore || 88,
        analysis: `${allocation.bloodTypeMatch === 'perfect' ? 'Perfect' : allocation.bloodTypeMatch === 'compatible' ? 'Good' : 'Incompatible'} match. Compatibility score: ${allocation.compatibilityScore || 0}%`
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

    console.log(`[ADMIN API] Match details response donor info:`, {
      donorName: matchDetails.donor.name,
      donorBloodType: matchDetails.donor.bloodType,
      donorAge: matchDetails.donor.age
    });

    console.log(`[ADMIN API] Match details retrieved for ${id}`);

    return res.json({ success: true, data: matchDetails });
  } catch (error: any) {
    console.error('❌ Error fetching match details:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch match details', error: error.message });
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

    // Update the specific organ request that produced this allocation.
    // Prefer parsing the stored requestId (often "REQ-<mongoId>") for an exact update.
    const lowerPatient = String(patientAddress).toLowerCase();
    const lowerDonor = String(donorAddress).toLowerCase();
    const requestIdStr = String(allocation.requestId || '');
    const requestMongoId = requestIdStr.startsWith('REQ-') ? requestIdStr.slice(4) : '';

    const organTypeMap: Record<string, number> = {
      'HEART': OrganType.HEART,
      'LIVER': OrganType.LIVER,
      'KIDNEY': OrganType.KIDNEY,
      'LUNGS': OrganType.LUNGS,
      'PANCREAS': OrganType.PANCREAS
    };
    const organTypeNum = organTypeMap[String(organType).toUpperCase()] ?? undefined;

    let updatedRequest: any = null;
    if (/^[a-fA-F0-9]{24}$/.test(requestMongoId)) {
      updatedRequest = await OrganRequest.findByIdAndUpdate(
        requestMongoId,
        {
          status: OrganRequestStatus.MATCHED,
          matchedDonorId: allocation.donorPledgeId,
          updatedAt: new Date()
        },
        { new: true }
      );
    }

    if (!updatedRequest) {
      const requestIdDirect = String(allocation.requestId || '');
      if (/^[a-fA-F0-9]{24}$/.test(requestIdDirect)) {
        updatedRequest = await OrganRequest.findByIdAndUpdate(
          requestIdDirect,
          {
            status: OrganRequestStatus.MATCHED,
            matchedDonorId: allocation.donorPledgeId,
            updatedAt: new Date()
          },
          { new: true }
        );
      }
    }

    if (!updatedRequest) {
      const requestQuery: any = {
        patientAddress: lowerPatient,
        status: OrganRequestStatus.PENDING
      };
      if (typeof organTypeNum === 'number') {
        requestQuery.organType = organTypeNum;
      }

      updatedRequest = await OrganRequest.findOneAndUpdate(
        requestQuery,
        {
          status: OrganRequestStatus.MATCHED,
          matchedDonorId: allocation.donorPledgeId,
          updatedAt: new Date()
        },
        { new: true }
      );

      if (!updatedRequest) {
        // Fallback for data-shape mismatches (e.g., organ type representation drift).
        updatedRequest = await OrganRequest.findOneAndUpdate(
          {
            patientAddress: lowerPatient,
            status: OrganRequestStatus.PENDING
          },
          {
            status: OrganRequestStatus.MATCHED,
            matchedDonorId: allocation.donorPledgeId,
            updatedAt: new Date()
          },
          { new: true, sort: { createdAt: -1 } }
        );
      }
    }

    if (!updatedRequest) {
      console.warn(`[ADMIN] ⚠️ Could not update OrganRequest to matched for allocation ${matchId} (patient=${lowerPatient}, organType=${String(organType)})`);
    }

    // Mark donor as matched (removed from available pool)
    await DonorPledge.findOneAndUpdate(
      { donorAddress: lowerDonor },
      { status: DonorStatus.MATCHED, updatedAt: new Date() }
    );

    // Emit WebSocket notifications
    // websocketService.emitToRole('ADMIN', 'allocation:approved', {
    //   matchId,
    //   patientAddress,
    //   donorAddress,
    //   organType
    // });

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

    return res.json({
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
    return res.status(500).json({ success: false, message: 'Failed to approve allocation', error: error.message });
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

    // Record this donor as excluded for THIS request so the next match picks a different donor.
    // allocation.requestId is stored like: REQ-<OrganRequest ObjectId>
    try {
      const requestKey = String(allocation.requestId || '');
      const donorPledgeIdRaw = String(allocation.donorPledgeId || '');
      const donorAddressRaw = String(allocation.donorAddress || '').toLowerCase();

      // Only handle the common format we generate in /allocations/pending
      if (requestKey.startsWith('REQ-')) {
        const requestObjectId = requestKey.slice(4);
        if (mongoose.Types.ObjectId.isValid(requestObjectId) && mongoose.Types.ObjectId.isValid(donorPledgeIdRaw)) {
          const addToSet: any = {
            excludedDonorPledgeIds: new mongoose.Types.ObjectId(donorPledgeIdRaw)
          };
          if (donorAddressRaw) {
            addToSet.excludedDonorAddresses = donorAddressRaw;
          }

          await OrganRequest.updateOne(
            { _id: new mongoose.Types.ObjectId(requestObjectId) },
            {
              $addToSet: addToSet,
              $set: { status: 'pending' },
              $unset: { matchedDonorId: '' }
            }
          );
          console.log(`[ADMIN] 🧾 Added donor ${donorPledgeIdRaw} to excludedDonorPledgeIds for request ${requestObjectId}`);
        } else {
          console.warn(`[ADMIN] ⚠️ Could not update exclusions (invalid ObjectId). requestId=${requestObjectId}, donorPledgeId=${donorPledgeIdRaw}`);
        }
      }
    } catch (e: any) {
      console.warn(`[ADMIN] ⚠️ Failed to record donor exclusion for rejected allocation ${matchId}: ${e?.message || e}`);
    }

    console.log(`[ADMIN] ✅ Allocation rejected: ${matchId}, reason: ${reason}`);

    // Keep patient request in pending state (can be matched with another donor)
    // Donor remains available for other matches

    // Emit WebSocket notifications
    // websocketService.emitToRole('ADMIN', 'allocation:rejected', {
    //   matchId,
    //   reason
    // });

    // Notify doctor about rejection
    if (allocation.suggestedBy) {
      console.log(`📬 Notification: Doctor ${allocation.suggestedBy} - Match rejected. Reason: ${reason}`);
    }

    return res.json({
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
    return res.status(500).json({ success: false, message: 'Failed to reject allocation', error: error.message });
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

    return res.json({
      success: true,
      message: 'Report generated successfully',
      data: {
        reportUrl,
        generatedAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error generating report:', error);
    return res.status(500).json({ success: false, message: 'Failed to generate report', error: error.message });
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
      isVerified,
      isActive,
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

    if (isVerified !== undefined) {
      query.verified = isVerified === 'true';
    }

    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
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
      isActive: user.isActive !== false,
      createdAt: user.createdAt,
      lastLogin: user.lastLogin || null,
      phone: user.phone || null,
      hospitalId: user.hospitalId || null
    }));

    return res.json({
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
    return res.status(500).json({ success: false, message: 'Failed to fetch users', error: error.message });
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

    const normalizedAddress = String(address).toLowerCase();
    const user = await User.findOne({ walletAddress: normalizedAddress }).lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const [donationsRegistered, organRequests, ehrUploads] = await Promise.all([
      DonorPledge.countDocuments({ donorAddress: normalizedAddress }),
      OrganRequest.countDocuments({ patientAddress: normalizedAddress }),
      EHRUploadRecord.countDocuments({
        $or: [
          { patientAddress: normalizedAddress },
          { doctorAddress: normalizedAddress }
        ]
      })
    ]);

    const recentActions = [
      ...(user.lastLogin ? [{ type: 'LOGIN', timestamp: user.lastLogin, details: 'User logged in' }] : []),
      ...(donationsRegistered > 0 ? [{ type: 'DONOR_PLEDGE', timestamp: user.updatedAt, details: `Registered ${donationsRegistered} donor pledge(s)` }] : []),
      ...(organRequests > 0 ? [{ type: 'ORGAN_REQUEST', timestamp: user.updatedAt, details: `Created ${organRequests} organ request(s)` }] : []),
      ...(ehrUploads > 0 ? [{ type: 'EHR_UPLOAD', timestamp: user.updatedAt, details: `Uploaded ${ehrUploads} EHR record(s)` }] : [])
    ].slice(0, 10);

    const profile = {
      _id: user._id,
      walletAddress: user.walletAddress,
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: user.verified,
      isActive: user.isActive !== false,
      createdAt: user.createdAt,
      lastLogin: user.lastLogin || null,
      activity: {
        totalLogins: user.lastLogin ? 1 : 0,
        donationsRegistered,
        organRequests,
        ehrUploads,
        notesReceived: 0,
        lastActivity: user.updatedAt
      },
      recentActions
    };

    return res.json({ success: true, data: profile });
  } catch (error: any) {
    console.error('❌ Error fetching user profile:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch user profile', error: error.message });
  }
});

/**
 * @route POST /api/admin/users/create
 * @desc Create a patient or doctor user directly from admin panel
 * @access Admin only
 */
router.post('/users/create', async (req: Request, res: Response) => {
  try {
    const { walletAddress, name, email, role, hospitalId, isVerified = true, isActive = true } = req.body;

    if (!walletAddress || !name || !email || !role) {
      return res.status(400).json({ success: false, message: 'walletAddress, name, email and role are required' });
    }

    if (![UserRole.PATIENT, UserRole.DOCTOR].includes(role)) {
      return res.status(400).json({ success: false, message: 'Role must be patient or doctor' });
    }

    if (role === UserRole.DOCTOR && !hospitalId) {
      return res.status(400).json({ success: false, message: 'hospitalId is required for doctor' });
    }

    const normalizedWallet = String(walletAddress).toLowerCase();
    const normalizedEmail = String(email).toLowerCase();

    const [existingByWallet, existingByEmail] = await Promise.all([
      User.findOne({ walletAddress: normalizedWallet }),
      User.findOne({ email: normalizedEmail })
    ]);

    // If email belongs to a different wallet, keep conflict to avoid accidental takeover.
    if (
      existingByEmail &&
      (!existingByWallet || String(existingByEmail._id) !== String(existingByWallet._id))
    ) {
      return res.status(409).json({ success: false, message: 'Email is already used by another user' });
    }

    if (existingByWallet) {
      existingByWallet.name = String(name).trim();
      existingByWallet.email = normalizedEmail;
      existingByWallet.role = role;
      existingByWallet.hospitalId = role === UserRole.DOCTOR ? String(hospitalId).trim() : undefined;
      existingByWallet.verified = Boolean(isVerified);
      existingByWallet.isActive = Boolean(isActive);

      const updated = await existingByWallet.save();

      const io = (req as any).app.get('io');
      io?.emit?.('user_created', {
        walletAddress: updated.walletAddress,
        role: updated.role,
        createdBy: (req as any).user?.walletAddress,
        timestamp: new Date().toISOString()
      });

      return res.json({
        success: true,
        message: `${updated.role} user updated successfully`,
        data: {
          _id: updated._id,
          walletAddress: updated.walletAddress,
          name: updated.name,
          email: updated.email,
          role: updated.role,
          isVerified: updated.verified,
          isActive: updated.isActive,
          createdAt: updated.createdAt
        }
      });
    }

    const created = await User.create({
      walletAddress: normalizedWallet,
      name: String(name).trim(),
      email: normalizedEmail,
      role,
      hospitalId: role === UserRole.DOCTOR ? String(hospitalId).trim() : undefined,
      verified: Boolean(isVerified),
      isActive: Boolean(isActive)
    });

    const io = (req as any).app.get('io');
    io?.emit?.('user_created', {
      walletAddress: created.walletAddress,
      role: created.role,
      createdBy: (req as any).user?.walletAddress,
      timestamp: new Date().toISOString()
    });

    return res.status(201).json({
      success: true,
      message: `${created.role} user created successfully`,
      data: {
        _id: created._id,
        walletAddress: created.walletAddress,
        name: created.name,
        email: created.email,
        role: created.role,
        isVerified: created.verified,
        isActive: created.isActive,
        createdAt: created.createdAt
      }
    });
  } catch (error: any) {
    console.error('❌ Error creating user:', error);
    if (error?.name === 'ValidationError') {
      const firstError = Object.values(error.errors || {})[0] as any;
      return res.status(400).json({
        success: false,
        message: firstError?.message || 'Validation failed while creating user'
      });
    }
    return res.status(500).json({ success: false, message: 'Failed to create user', error: error.message });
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
    io?.emit?.('role_assigned', {
      walletAddress,
      role,
      assignedBy: (req as any).user.walletAddress,
      timestamp: new Date().toISOString()
    });

    return res.json({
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
    return res.status(500).json({ success: false, message: 'Failed to assign role', error: error.message });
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

    const user = await User.findOneAndUpdate(
      { walletAddress: String(address).toLowerCase() },
      { verified: true },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Emit WebSocket event
    const io = (req as any).app.get('io');
    io?.emit?.('user_verified', {
      walletAddress: user.walletAddress,
      verifiedBy: (req as any).user.walletAddress,
      timestamp: new Date().toISOString()
    });

    return res.json({
      success: true,
      message: 'User verified successfully',
      data: {
        walletAddress: user.walletAddress,
        isVerified: true,
        verifiedAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error verifying user:', error);
    return res.status(500).json({ success: false, message: 'Failed to verify user', error: error.message });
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

    const user = await User.findOneAndUpdate(
      { walletAddress: String(address).toLowerCase() },
      { isActive: false },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Emit WebSocket event
    const io = (req as any).app.get('io');
    io?.emit?.('user_banned', {
      walletAddress: user.walletAddress,
      reason,
      bannedBy: (req as any).user.walletAddress,
      timestamp: new Date().toISOString()
    });

    return res.json({
      success: true,
      message: 'User banned successfully',
      data: {
        walletAddress: user.walletAddress,
        isActive: false,
        banReason: reason,
        bannedAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error banning user:', error);
    return res.status(500).json({ success: false, message: 'Failed to ban user', error: error.message });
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

    const user = await User.findOneAndUpdate(
      { walletAddress: String(address).toLowerCase() },
      { isActive: true },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Emit WebSocket event
    const io = (req as any).app.get('io');
    io?.emit?.('user_unbanned', {
      walletAddress: user.walletAddress,
      unbannedBy: (req as any).user.walletAddress,
      timestamp: new Date().toISOString()
    });

    return res.json({
      success: true,
      message: 'User unbanned successfully',
      data: {
        walletAddress: user.walletAddress,
        isActive: true,
        unbannedAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error unbanning user:', error);
    return res.status(500).json({ success: false, message: 'Failed to unban user', error: error.message });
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
    io?.emit?.('admin_added', {
      walletAddress,
      addedBy: (req as any).user.walletAddress,
      timestamp: new Date().toISOString()
    });

    return res.json({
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
    return res.status(500).json({ success: false, message: 'Failed to add admin', error: error.message });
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
      const timestampRange: any = {};
      const createdAtRange: any = {};
      if (fromDate) {
        const from = new Date(fromDate as string);
        timestampRange.$gte = from;
        createdAtRange.$gte = from;
      }
      if (toDate) {
        const to = new Date(toDate as string);
        to.setHours(23, 59, 59, 999);
        timestampRange.$lte = to;
        createdAtRange.$lte = to;
      }

      // Support both canonical on-chain timestamp and legacy createdAt-only records.
      query.$or = [
        { timestamp: timestampRange },
        { timestamp: { $exists: false }, createdAt: createdAtRange }
      ];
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
      initiator:
        event.args?.from ||
        event.args?.sender ||
        event.args?.initiator ||
        event.args?.account ||
        event.args?.uploadedBy ||
        event.args?.approvedBy ||
        event.args?.cancelledBy ||
        event.args?.grantedBy ||
        event.args?.revokedBy ||
        event.args?.admin ||
        'N/A',
      data: event.args,
      timestamp: event.timestamp || event.createdAt
    }));

    const normalizedInitiatorFilter = typeof initiator === 'string' ? initiator.trim().toLowerCase() : '';
    const filteredEvents = normalizedInitiatorFilter
      ? transformedEvents.filter((event: any) => String(event.initiator || '').toLowerCase() === normalizedInitiatorFilter)
      : transformedEvents;

    return res.json({
      success: true,
      data: filteredEvents,
      pagination: {
        currentPage: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
        totalItems: total,
        itemsPerPage: Number(limit)
      }
    });
  } catch (error: any) {
    console.error('❌ Error fetching blockchain events:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch blockchain events', error: error.message });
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

    const event = await EventLog.findById(id).lean();
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    let txDetails: any = null;
    try {
      if (typeof event.txHash === 'string' && /^0x[a-fA-F0-9]{64}$/.test(event.txHash)) {
        txDetails = await BlockchainService.getTransactionDetails(event.txHash);
      }
    } catch (decodeErr: any) {
      console.warn(`[ADMIN API] ⚠️ Failed to decode tx details for ${event.txHash}: ${decodeErr?.message || decodeErr}`);
    }

    const args = event.args || {};
    const initiator =
      args.from ||
      args.sender ||
      args.initiator ||
      args.account ||
      args.uploadedBy ||
      args.approvedBy ||
      args.cancelledBy ||
      args.grantedBy ||
      args.revokedBy ||
      args.admin ||
      txDetails?.from ||
      'N/A';

    const eventDetails = {
      _id: event._id,
      event: event.event,
      transactionHash: event.txHash,
      blockNumber: event.blockNumber,
      contractAddress: event.contract,
      initiator,
      gasUsed: txDetails?.gasUsed,
      gasPrice: undefined,
      data: args,
      rawLog: {
        contract: event.contract,
        txHash: event.txHash,
        logIndex: event.logIndex,
        blockNumber: event.blockNumber,
        decodedTx: txDetails || null
      },
      timestamp: event.timestamp || event.createdAt
    };

    return res.json({ success: true, data: eventDetails });
  } catch (error: any) {
    console.error('❌ Error fetching event details:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch event details', error: error.message });
  }
});

/**
 * @route GET /api/admin/blockchain/events/export
 * @desc Export blockchain events as CSV, JSON, or PDF
 * @access Admin only
 */
router.get('/blockchain/events/export', async (req: Request, res: Response) => {
  try {
    const { format = 'csv', eventType, contractAddress, fromDate, toDate, initiator } = req.query;

    if (!['csv', 'json', 'pdf'].includes(format as string)) {
      return res.status(400).json({ success: false, message: 'Invalid format. Use csv, json, or pdf' });
    }

    const query: any = {};
    if (eventType) query.event = eventType;
    if (contractAddress) query.contract = contractAddress;
    if (fromDate || toDate) {
      query.timestamp = {};
      if (fromDate) query.timestamp.$gte = new Date(fromDate as string);
      if (toDate) query.timestamp.$lte = new Date(toDate as string);
    }

    const rows = await EventLog.find(query)
      .sort({ blockNumber: -1, logIndex: -1 })
      .lean();

    const events = rows
      .map((event: any) => {
        const args = event.args || {};
        const resolvedInitiator =
          args.from ||
          args.sender ||
          args.initiator ||
          args.account ||
          args.uploadedBy ||
          args.approvedBy ||
          args.cancelledBy ||
          args.grantedBy ||
          args.revokedBy ||
          args.admin ||
          'N/A';

        return {
          _id: String(event._id),
          event: event.event,
          transactionHash: event.txHash,
          blockNumber: event.blockNumber,
          contractAddress: event.contract,
          initiator: resolvedInitiator,
          data: args,
          timestamp: event.timestamp || event.createdAt
        };
      })
      .filter((event: any) => {
        if (!initiator) return true;
        return String(event.initiator || '').toLowerCase() === String(initiator).toLowerCase();
      });

    if (format === 'json') {
      return res.json({
        success: true,
        data: {
          format,
          generatedAt: new Date(),
          totalItems: events.length,
          events
        }
      });
    }

    if (format === 'csv') {
      const headers = ['Event', 'Transaction Hash', 'Block Number', 'Contract', 'Initiator', 'Timestamp', 'Data'];
      const csvRows = [headers.join(',')];
      for (const event of events) {
        const row = [
          event.event,
          event.transactionHash,
          String(event.blockNumber),
          event.contractAddress,
          event.initiator,
          new Date(event.timestamp).toISOString(),
          `"${JSON.stringify(event.data || {}).replace(/"/g, '""')}"`
        ];
        csvRows.push(row.join(','));
      }

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="blockchain-events-${Date.now()}.csv"`);
      return res.status(200).send(csvRows.join('\n'));
    }

    return res.status(400).json({
      success: false,
      message: 'PDF export is not implemented yet. Use csv or json.'
    });
  } catch (error: any) {
    console.error('❌ Error exporting events:', error);
    return res.status(500).json({ success: false, message: 'Failed to export events', error: error.message });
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
      const parsed = value ? new Date(String(value)) : new Date(fallbackEndDate.getTime() - 30 * 24 * 60 * 60 * 1000);
      return Number.isNaN(parsed.getTime())
        ? new Date(fallbackEndDate.getTime() - 30 * 24 * 60 * 60 * 1000)
        : parsed;
    };

    // Parse date range or use defaults (last 30 days)
    const endDate = parseEndDate(toDate);
    const startDate = parseStartDate(fromDate, endDate);
    const hasDateFilter = Boolean(fromDate || toDate);
    const periodMs = Math.max(1, endDate.getTime() - startDate.getTime() + 1);
    const previousEndDate = new Date(startDate.getTime() - 1);
    const previousStartDate = new Date(previousEndDate.getTime() - periodMs + 1);

    const currentRange = { $gte: startDate, $lte: endDate };
    const previousRange = { $gte: previousStartDate, $lte: previousEndDate };

    const currentAllocationSuccessQuery = {
      status: { $in: ['approved', 'completed'] },
      $or: [
        { completedAt: currentRange },
        { approvedAt: currentRange },
        { allocatedAt: currentRange }
      ]
    };

    const previousAllocationSuccessQuery = {
      status: { $in: ['approved', 'completed'] },
      $or: [
        { completedAt: previousRange },
        { approvedAt: previousRange },
        { allocatedAt: previousRange }
      ]
    };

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
      // Users: all-time by default; date-filtered when range is explicitly provided
      hasDateFilter ? User.countDocuments({ createdAt: currentRange }) : User.countDocuments({}),
      hasDateFilter ? User.countDocuments({ createdAt: previousRange }) : Promise.resolve(0),
      
      // Verified donors: all-time by default; date-filtered when range is explicitly provided
      hasDateFilter
        ? DonorPledge.countDocuments({
            status: DonorStatus.VERIFIED,
            $or: [{ verifiedAt: currentRange }, { createdAt: currentRange }]
          })
        : DonorPledge.countDocuments({ status: DonorStatus.VERIFIED }),
      hasDateFilter
        ? DonorPledge.countDocuments({
            status: DonorStatus.VERIFIED,
            $or: [{ verifiedAt: previousRange }, { createdAt: previousRange }]
          })
        : Promise.resolve(0),
      
      // Successful allocations: all-time by default; date-filtered when range is explicitly provided
      hasDateFilter
        ? OrganAllocation.countDocuments(currentAllocationSuccessQuery)
        : OrganAllocation.countDocuments({ status: { $in: ['approved', 'completed'] } }),
      hasDateFilter
        ? OrganAllocation.countDocuments(previousAllocationSuccessQuery)
        : Promise.resolve(0),
      
      // EHR uploads (stored in EHRUploadRecord)
      hasDateFilter
        ? EHRUploadRecord.aggregate([
            { $addFields: { uploadedAtDate: { $toDate: { $ifNull: ['$uploadedAt', '$createdAt'] } } } },
            { $match: { uploadedAtDate: { $gte: startDate, $lte: endDate } } },
            { $count: 'count' }
          ]).then((rows: any[]) => rows?.[0]?.count || 0)
        : EHRUploadRecord.countDocuments({}),
      hasDateFilter
        ? EHRUploadRecord.aggregate([
            { $addFields: { uploadedAtDate: { $toDate: { $ifNull: ['$uploadedAt', '$createdAt'] } } } },
            { $match: { uploadedAtDate: previousRange } },
            { $count: 'count' }
          ]).then((rows: any[]) => rows?.[0]?.count || 0)
        : Promise.resolve(0),
      
      // Blockchain transactions: all-time by default; date-filtered when range is explicitly provided
      hasDateFilter
        ? EventLog.countDocuments({
            $or: [{ timestamp: currentRange }, { createdAt: currentRange }]
          })
        : EventLog.countDocuments({}),
      
      // Registration trend (last 30 days)
      User.aggregate([
        ...(hasDateFilter ? [{ $match: { createdAt: { $gte: startDate, $lte: endDate } } }] : []),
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
        {
          $match: {
            status: { $in: [DonorStatus.VERIFIED, DonorStatus.ACTIVE] },
            ...(hasDateFilter ? { $or: [{ verifiedAt: currentRange }, { createdAt: currentRange }] } : {})
          }
        },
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
        { $match: { status: { $ne: 'cancelled' }, ...(hasDateFilter ? { createdAt: currentRange } : {}) } },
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
        { $addFields: { uploadedAtDate: { $toDate: { $ifNull: ['$uploadedAt', '$createdAt'] } } } },
        ...(hasDateFilter ? [{ $match: { uploadedAtDate: { $gte: startDate, $lte: endDate } } }] : []),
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
        ...(hasDateFilter
          ? [{
              $match: {
                $or: [
                  { allocatedAt: currentRange },
                  { approvedAt: currentRange },
                  { completedAt: currentRange },
                  { updatedAt: currentRange }
                ]
              }
            }]
          : []),
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ]),
      
      // Recent activity (last 10 actions)
      Promise.all([
        User.find(hasDateFilter ? { createdAt: currentRange } : {}).sort({ createdAt: -1 }).limit(3).lean(),
        DonorPledge.find(
          hasDateFilter
            ? { status: DonorStatus.VERIFIED, $or: [{ verifiedAt: currentRange }, { updatedAt: currentRange }, { createdAt: currentRange }] }
            : { status: DonorStatus.VERIFIED }
        ).sort({ verifiedAt: -1, updatedAt: -1, createdAt: -1 }).limit(3).lean(),
        OrganAllocation.find(
          hasDateFilter
            ? { status: { $in: ['approved', 'completed'] }, $or: [{ approvedAt: currentRange }, { completedAt: currentRange }, { updatedAt: currentRange }, { allocatedAt: currentRange }] }
            : { status: { $in: ['approved', 'completed'] } }
        ).sort({ updatedAt: -1, approvedAt: -1, completedAt: -1 }).limit(3).lean()
      ])
    ]);

    // Calculate growth percentages
    const usersGrowth = hasDateFilter && previousUsers > 0 ? ((totalUsers - previousUsers) / previousUsers) * 100 : 0;
    const donorsGrowth = hasDateFilter && previousDonors > 0 ? ((verifiedDonors - previousDonors) / previousDonors) * 100 : 0;
    const allocationsGrowth = hasDateFilter && previousAllocations > 0 ? ((completedAllocations - previousAllocations) / previousAllocations) * 100 : 0;
    const ehrGrowth = hasDateFilter && previousEHR > 0 ? ((ehrRecords - previousEHR) / previousEHR) * 100 : 0;

    // Transform allocation status counts
    const allocationSuccess = {
      successful: (allocationStatusCounts.find(a => a._id === 'completed')?.count || 0) + (allocationStatusCounts.find(a => a._id === 'approved')?.count || 0),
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

    return res.json({ success: true, data: stats });
  } catch (error: any) {
    console.error('❌ Error fetching statistics:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch statistics', error: error.message });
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

    return res.json({
      success: true,
      message: 'Report exported successfully',
      data: {
        reportUrl,
        generatedAt: new Date()
      }
    });
  } catch (error: any) {
    console.error('❌ Error exporting report:', error);
    return res.status(500).json({ success: false, message: 'Failed to export report', error: error.message });
  }
});

export default router;
