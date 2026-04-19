import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { authenticate } from '../middleware/auth';
import { devAuthBypass } from '../middleware/devAuth';
import { BlockchainService } from '../utils/blockchain';
import { BloodType, OrganType, UrgencyLevel, RequestStatus } from '../config/constants';
import { OrganRequest } from '../models/OrganRequest';
import { User } from '../models/User';
import { emailService } from '../services/email';
import { websocketService } from '../services/websocket';

const router = express.Router();

// Use dev auth bypass in development mode
const authMiddleware = process.env.NODE_ENV === 'development' ? devAuthBypass : authenticate;

// Helper: Map blood type enum to human-readable string
const bloodTypeToString = (bloodType: BloodType | number): string => {
  const bloodTypeNum = typeof bloodType === 'number' ? bloodType : Number(bloodType);
  const mapping: Record<number, string> = {
    [BloodType.A_POSITIVE]: 'A+',
    [BloodType.A_NEGATIVE]: 'A-',
    [BloodType.B_POSITIVE]: 'B+',
    [BloodType.B_NEGATIVE]: 'B-',
    [BloodType.AB_POSITIVE]: 'AB+',
    [BloodType.AB_NEGATIVE]: 'AB-',
    [BloodType.O_POSITIVE]: 'O+',
    [BloodType.O_NEGATIVE]: 'O-'
  };
  return mapping[bloodTypeNum] || 'Unknown';
};

// Helper: Map organ type enum to human-readable string
const organTypeToString = (organType: OrganType | number): string => {
  const organNum = typeof organType === 'number' ? organType : Number(organType);
  const mapping: Record<number, string> = {
    [OrganType.HEART]: 'Heart',
    [OrganType.LIVER]: 'Liver',
    [OrganType.KIDNEY]: 'Kidney',
    [OrganType.LUNGS]: 'Lungs',
    [OrganType.PANCREAS]: 'Pancreas'
  };
  return mapping[organNum] || 'Unknown';
};

// Helper: Map urgency level enum to human-readable string
const urgencyToString = (urgency: UrgencyLevel | number): string => {
  const urgencyNum = typeof urgency === 'number' ? urgency : Number(urgency);
  const mapping: Record<number, string> = {
    0: 'Low',
    1: 'Medium',
    2: 'High',
    3: 'Critical',
    4: 'Emergency'
  };
  return mapping[urgencyNum] || 'Unknown';
};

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

// Configure multer for medical reports
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req: any, file: any, cb: any) => {
    const allowedTypes = ['application/pdf'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF is allowed.'));
    }
  }
});

/**
 * POST /api/requests/create
 * Create a new organ request
 */
router.post('/create', authMiddleware, upload.single('doctorReport'), async (req, res) => {
  try {
    const {
      organType,
      urgency,
      bloodType,
      medicalCondition,
      hospitalName,
      patientAddress,
      txHash: clientTxHashRaw,
      gasUsed: clientGasUsedRaw
    } = req.body;

    if (!organType || !urgency || !bloodType || !medicalCondition || !hospitalName || !patientAddress) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }

    // Encrypt medical condition
    const algorithm = 'aes-256-gcm';
    const key = crypto.randomBytes(32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    
    const encryptedCondition = Buffer.concat([
      cipher.update(medicalCondition, 'utf8'),
      cipher.final()
    ]);

    // Handle doctor report if uploaded
    let reportHash = null;
    let encryptedReport = null;
    
    if (req.file) {
      const reportCipher = crypto.createCipheriv(algorithm, key, crypto.randomBytes(16));
      encryptedReport = Buffer.concat([
        reportCipher.update(req.file.buffer),
        reportCipher.final()
      ]);
      
      reportHash = crypto
        .createHash('sha256')
        .update(encryptedReport)
        .digest('hex');
    }

    const clientTxHash = typeof clientTxHashRaw === 'string' ? clientTxHashRaw.trim() : '';
    const clientGasUsed = typeof clientGasUsedRaw === 'string' ? clientGasUsedRaw.trim() : '';

    let txHash = clientTxHash && clientTxHash.startsWith('0x')
      ? clientTxHash
      : ('0x' + crypto.randomBytes(32).toString('hex'));
    let gasUsed = clientGasUsed || '0';

    // Smart contract supports UrgencyLevel enum: 0=LOW, 1=MEDIUM, 2=HIGH, 3=CRITICAL
    // Frontend sends: 1=LOW, 2=MEDIUM, 3=HIGH, 4=CRITICAL, 5=EMERGENCY
    // Emergency does not exist on-chain, so we map EMERGENCY -> CRITICAL for blockchain calls.
    const urgencyParsed = parseInt(urgency, 10);
    if (!Number.isFinite(urgencyParsed)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid urgency level. Must be a number between 1 and 5'
      });
    }

    const urgencyEnumRaw = urgencyParsed - 1; // 0..4
    if (urgencyEnumRaw < 0 || urgencyEnumRaw > 4) {
      return res.status(400).json({
        success: false,
        message: 'Invalid urgency level. Must be between 1 and 5'
      });
    }

    const urgencyEnum = urgencyEnumRaw >= UrgencyLevel.CRITICAL
      ? UrgencyLevel.CRITICAL
      : (urgencyEnumRaw as UrgencyLevel);

    // Try to create organ request on blockchain.
    // If frontend provided a txHash (MetaMask-signed), skip server-side signing to avoid duplicate on-chain requests.
    if (clientTxHash) {
      console.log('✅ Using client-provided MetaMask transaction hash for organ request');
      console.log(`   TX Hash: ${txHash}`);
      if (gasUsed && gasUsed !== '0') console.log(`   Gas Used: ${gasUsed}`);
    } else {
      try {
        console.log('🔗 Attempting blockchain transaction for organ request...');
        
        // Convert to enum numbers
        const organTypeMap: Record<string, number> = {
          'HEART': 0, 'LIVER': 1, 'KIDNEY': 2, 'LUNGS': 3, 'LUNG': 3, 'PANCREAS': 4,
          // Frontend sends these but backend only supports 5 organs - map as fallback
          'CORNEA': 2, 'INTESTINE': 1, 'TISSUE': 2, 'BONE_MARROW': 2
        };
        const bloodTypeMap: Record<string, number> = {
          'A_POS': 0, 'A_NEG': 1, 'B_POS': 2, 'B_NEG': 3,
          'O_POS': 4, 'O_NEG': 5, 'AB_POS': 6, 'AB_NEG': 7
        };
        
        const organEnum = organTypeMap[organType] ?? 0;
        const bloodEnum = bloodTypeMap[bloodType] ?? 4;
        
        const blockchainResult = await BlockchainService.createOrganRequestOnChain({
          organType: organEnum as OrganType,
          urgency: urgencyEnum as UrgencyLevel,
          bloodType: bloodEnum as BloodType,
          medicalNotes: medicalCondition
        });
        
        // Use real transaction hash
        txHash = blockchainResult.txHash;
        gasUsed = blockchainResult.gasUsed;
        console.log(`✅ Blockchain transaction successful!`);
        console.log(`   TX Hash: ${txHash}`);
        console.log(`   Gas Used: ${gasUsed}`);
        
      } catch (blockchainError: any) {
        console.error('❌ Blockchain transaction failed:', blockchainError.message);
        return res.status(500).json({
          success: false,
          error: 'Blockchain transaction failed. Please ensure Ganache is running and contracts are deployed.',
          details: blockchainError.message
        });
      }
    }

    // Map blood type string to enum number (same as donors route)
    // Handle both "O_POS" and "O+" formats, trim spaces
    const bloodTypeStringMap: Record<string, BloodType> = {
      'A_POS': BloodType.A_POSITIVE,
      'A+': BloodType.A_POSITIVE,
      'A_NEG': BloodType.A_NEGATIVE,
      'A-': BloodType.A_NEGATIVE,
      'B_POS': BloodType.B_POSITIVE,
      'B+': BloodType.B_POSITIVE,
      'B_NEG': BloodType.B_NEGATIVE,
      'B-': BloodType.B_NEGATIVE,
      'AB_POS': BloodType.AB_POSITIVE,
      'AB+': BloodType.AB_POSITIVE,
      'AB_NEG': BloodType.AB_NEGATIVE,
      'AB-': BloodType.AB_NEGATIVE,
      'O_POS': BloodType.O_POSITIVE,
      'O+': BloodType.O_POSITIVE,
      'O_NEG': BloodType.O_NEGATIVE,
      'O-': BloodType.O_NEGATIVE
    };

    // Map organ type string to enum number
    const organTypeStringMap: Record<string, OrganType> = {
      'HEART': OrganType.HEART,
      'LIVER': OrganType.LIVER,
      'KIDNEY': OrganType.KIDNEY,
      'LUNG': OrganType.LUNGS,
      'LUNGS': OrganType.LUNGS,
      'PANCREAS': OrganType.PANCREAS,
      // Frontend sends these but backend only supports 5 organs - map as fallback
      'CORNEA': OrganType.KIDNEY,
      'INTESTINE': OrganType.LIVER,
      'TISSUE': OrganType.KIDNEY,
      'BONE_MARROW': OrganType.KIDNEY
    };

    // Normalize and map blood type - trim spaces and convert
    const normalizedBloodType = bloodType.trim().toUpperCase().replace(/\s+/g, '');
    const bloodTypeEnum = bloodTypeStringMap[normalizedBloodType];
    const organTypeEnum = organTypeStringMap[organType];

    console.log('🔢 Blood type enum:', bloodTypeEnum, '(from', bloodType, '-> normalized:', normalizedBloodType, ')');
    console.log('🔢 Organ type enum:', organTypeEnum, '(from', organType, ')');

    if (bloodTypeEnum === undefined) {
      return res.status(400).json({
        success: false,
        message: `Invalid blood type: ${bloodType}`
      });
    }

    if (organTypeEnum === undefined) {
      return res.status(400).json({
        success: false,
        message: `Invalid organ type: ${organType}`
      });
    }

    // Extract patient name, age, and contact from request body
    const patientName = req.body.patientName || undefined;
    const patientAge = req.body.age ? parseInt(req.body.age) : undefined;
    const contactPhone = req.body.contactPhone || undefined;

    // Create request with real blockchain txHash - Save to MongoDB
    const organRequest = new OrganRequest({
      patientAddress: patientAddress.toLowerCase(),
      patientName,
      age: patientAge,
      contactPhone,
      organType: organTypeEnum,
      urgency: urgencyEnum, // Already validated and adjusted (0-4)
      bloodType: bloodTypeEnum,
      medicalReport: encryptedCondition.toString('base64'),
      medicalReportHash: reportHash || crypto.createHash('sha256').update(medicalCondition).digest('hex'),
      hospitalId: hospitalName, // Using hospitalName as hospitalId for now
      doctorNotes: medicalCondition, // Store original medical condition
      status: RequestStatus.PENDING,
      priority: 0, // Will be calculated by pre-save hook
      blockchainTxHash: txHash
    });

    await organRequest.save();

    console.log(`✅ Organ request saved to MongoDB: ${organRequest._id} for ${patientAddress}`);
    console.log(`✅ Status: ${organRequest.status}, Priority: ${organRequest.priority}`);
    console.log(`[DB SAVE] Organ request saved: { _id: ${organRequest._id}, patientAddress: '${patientAddress}', status: '${organRequest.status}' }`);
    console.log(`📋 Full saved document:`, JSON.stringify({
      _id: organRequest._id,
      patientAddress: organRequest.patientAddress,
      organType: organRequest.organType,
      urgency: organRequest.urgency,
      bloodType: organRequest.bloodType,
      status: organRequest.status,
      priority: organRequest.priority,
      blockchainTxHash: organRequest.blockchainTxHash,
      createdAt: organRequest.createdAt
    }, null, 2));

    // Emit WebSocket event to admins about new pending request
    try {
      websocketService.notifyNewOrganRequest({
        _id: organRequest._id,
        patientAddress: organRequest.patientAddress,
        organType: OrganType[organRequest.organType],
        urgency: organRequest.urgency,
        bloodType: BloodType[organRequest.bloodType],
        status: organRequest.status,
        priority: organRequest.priority,
        createdAt: organRequest.createdAt
      });
      console.log(`📡 io.emit('admin:new-request', { _id: ${organRequest._id}, patientAddress: '${patientAddress}' })`);
    } catch (wsError) {
      console.error('⚠️ Failed to emit WebSocket event:', wsError);
    }

    // Email notifications (primary): notify admin that a new request exists
    try {
      const adminEmail = getAdminNotificationEmail();
      if (adminEmail) {
        const organLabel = organTypeToString(organRequest.organType);
        const bloodLabel = bloodTypeToString(organRequest.bloodType);
        const urgencyLabel = urgencyToString(organRequest.urgency);

        const subject = `New Organ Request: ${organLabel} (${bloodLabel})`;
        const html = `
          <html>
            <body style="font-family: Arial, sans-serif; padding: 16px;">
              <h2 style="margin: 0 0 12px 0;">New Organ Request Created</h2>
              <p style="margin: 0 0 8px 0;"><strong>Request ID:</strong> ${String(organRequest._id)}</p>
              <p style="margin: 0 0 8px 0;"><strong>Patient:</strong> ${patientName || 'Unknown'} (${organRequest.patientAddress})</p>
              <p style="margin: 0 0 8px 0;"><strong>Organ:</strong> ${organLabel}</p>
              <p style="margin: 0 0 8px 0;"><strong>Blood Type:</strong> ${bloodLabel}</p>
              <p style="margin: 0 0 8px 0;"><strong>Urgency:</strong> ${urgencyLabel}</p>
              <p style="margin: 0 0 8px 0;"><strong>Hospital:</strong> ${hospitalName}</p>
              <p style="margin: 0; color: #666; font-size: 12px;">Created at: ${organRequest.createdAt?.toISOString?.() ?? new Date().toISOString()}</p>
            </body>
          </html>
        `;
        await emailService.sendCustomEmail(adminEmail, subject, html);
      }
    } catch (emailError) {
      console.warn('⚠️ Failed to send admin organ-request email:', emailError);
    }

    // Optional: email the patient (confirmation) if we have a real email stored
    try {
      const patientUser = await User.findOne({ walletAddress: organRequest.patientAddress }).select('email name').lean();
      const patientEmail = patientUser?.email;
      if (looksLikeEmail(patientEmail)) {
        const organLabel = organTypeToString(organRequest.organType);
        const subject = `Organ Request Submitted: ${organLabel} - MedLink`;
        const html = `
          <html>
            <body style="font-family: Arial, sans-serif; padding: 16px;">
              <h2 style="margin: 0 0 12px 0;">Your organ request has been submitted</h2>
              <p style="margin: 0 0 8px 0;">We have received your request and the hospital/admin team has been notified.</p>
              <p style="margin: 0 0 8px 0;"><strong>Request ID:</strong> ${String(organRequest._id)}</p>
              <p style="margin: 0 0 8px 0;"><strong>Organ:</strong> ${organLabel}</p>
              <p style="margin: 0; color: #666; font-size: 12px;">You will be notified when a match is allocated.</p>
            </body>
          </html>
        `;
        await emailService.sendCustomEmail(patientEmail, subject, html);
      }
    } catch (emailError) {
      console.warn('⚠️ Failed to send patient organ-request confirmation email:', emailError);
    }

    return res.status(201).json({
      success: true,
      message: 'Organ request created successfully and saved to database',
      data: {
        requestId: organRequest._id,
        patientAddress: organRequest.patientAddress,
        organType: organRequest.organType,
        urgency: organRequest.urgency,
        bloodType: organRequest.bloodType,
        status: organRequest.status,
        priority: organRequest.priority,
        txHash: organRequest.blockchainTxHash,
        createdAt: organRequest.createdAt
      }
    });

  } catch (error: any) {
    console.error('❌ Error creating organ request:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create organ request',
      error: error.message
    });
  }
});

/**
 * GET /api/requests/my-requests/:patientAddress
 * Get all requests for a patient
 * Searches multiple possible fields and normalizes output
 */
router.get('/my-requests/:patientAddress', authMiddleware, async (req, res) => {
  try {
    const { patientAddress } = req.params;

    if (!patientAddress) {
      return res.status(400).json({
        success: false,
        message: 'Patient address is required'
      });
    }

    const normalizedAddress = patientAddress.toLowerCase();
    console.log(`🔍 Fetching organ requests for patient: ${normalizedAddress}`);

    // Query with $or to search all possible patient address fields
    const queryFilter = {
      $or: [
        { patientAddress: normalizedAddress },
        { patient: normalizedAddress },
        { walletAddress: normalizedAddress }
      ]
    };

    console.log(`📊 MongoDB query filter:`, JSON.stringify(queryFilter, null, 2));

    // Query MongoDB with flexible field matching
    const requests = await OrganRequest.find(queryFilter).sort({ createdAt: -1 });

    console.log(`✅ Found ${requests.length} organ requests for patient`);
    
    if (requests && requests.length > 0 && requests[0]) {
      const firstRequest = requests[0];
      console.log(`📋 Sample request fields:`, {
        _id: firstRequest._id,
        patientAddress: firstRequest.patientAddress,
        organType: firstRequest.organType,
        bloodType: firstRequest.bloodType,
        status: firstRequest.status
      });
    }

    // Normalize output with defensive type conversion
    return res.json({
      success: true,
      count: requests.length,
      data: requests.map(request => {
        // Defensive: coerce patientAddress to string
        let patientAddr = 'unknown';
        if (typeof request.patientAddress === 'string') {
          patientAddr = request.patientAddress;
        } else if (request.patientAddress && typeof request.patientAddress === 'object') {
          patientAddr = String(request.patientAddress);
        }

        return {
          _id: request._id,
          requestId: request._id,
          patientAddress: patientAddr,
          patientName: request.patientName || 'Unknown Patient',
          age: request.age || 0,
          contactPhone: request.contactPhone || 'N/A',
          organType: organTypeToString(request.organType),
          urgency: urgencyToString(request.urgency),
          urgencyLevel: request.urgency, // Return numeric value for frontend badges
          bloodType: bloodTypeToString(request.bloodType), // Convert enum to string like "O+"
          status: request.status || 'pending',
          matchedDonorId: request.matchedDonorId ? String(request.matchedDonorId) : null,
          txHash: request.blockchainTxHash || null,
          createdAt: request.createdAt,
          priority: request.priority || 0,
          hospitalId: request.hospitalId || 'N/A',
          medicalNotes: request.doctorNotes || '',
          updatedAt: request.updatedAt || request.createdAt
        };
      })
    });

  } catch (error: any) {
    console.error('❌ Error fetching requests:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch requests',
      error: error.message
    });
  }
});

/**
 * PUT /api/requests/cancel/:requestId
 * Cancel an organ request
 */
router.put('/cancel/:requestId', authMiddleware, async (req, res) => {
  try {
    const { requestId } = req.params;
    const { patientAddress } = req.body;

    console.log(`🔍 Cancelling request ${requestId} for patient ${patientAddress}`);

    // Find request in MongoDB
    const request = await OrganRequest.findOne({
      _id: requestId,
      patientAddress: patientAddress.toLowerCase()
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Request not found or unauthorized'
      });
    }

    if (request.status === RequestStatus.CANCELLED) {
      return res.status(400).json({
        success: false,
        message: 'Request is already cancelled'
      });
    }

    if ([RequestStatus.COMPLETED].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel a completed request'
      });
    }

    // Update request status using MongoDB
    request.status = RequestStatus.CANCELLED;
    await request.save();

    console.log(`✅ Organ request cancelled: ${requestId}`);

    return res.json({
      success: true,
      message: 'Request cancelled successfully',
      data: {
        status: 'cancelled'
      }
    });

  } catch (error: any) {
    console.error('❌ Error cancelling request:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to cancel request',
      error: error.message
    });
  }
});

/**
 * GET /api/requests/all
 * Get all organ requests (Admin/Doctor)
 */
router.get('/all', authMiddleware, async (req, res) => {
  try {
    const { status, organType } = req.query;

    console.log(`🔍 Admin fetching all organ requests with filters:`, { status, organType });

    // Build query filter
    const filter: any = {};
    if (status) {
      filter.status = status;
    }
    if (organType) {
      filter.organType = parseInt(organType as string); // Convert string to enum number
    }

    console.log(`📊 MongoDB query filter:`, filter);

    // Query MongoDB instead of in-memory array
    const requests = await OrganRequest.find(filter).sort({ priority: -1, createdAt: -1 });

    console.log(`✅ Found ${requests.length} organ requests`);

    return res.json({
      success: true,
      count: requests.length,
      data: requests.map(request => ({
        requestId: request._id,
        patientAddress: request.patientAddress,
        organType: request.organType,
        urgency: request.urgency,
        bloodType: request.bloodType,
        hospitalId: request.hospitalId,
        status: request.status,
        priority: request.priority,
        txHash: request.blockchainTxHash,
        createdAt: request.createdAt,
        matchedAt: request.matchedAt,
        matchedDonorId: request.matchedDonorId
      }))
    });

  } catch (error: any) {
    console.error('❌ Error fetching all requests:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch requests',
      error: error.message
    });
  }
});

export default router;
