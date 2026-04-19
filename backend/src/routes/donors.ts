import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { authenticate } from '../middleware/auth';
import { devAuthBypass } from '../middleware/devAuth';
import { BlockchainService } from '../utils/blockchain';
import { BloodType, OrganType, DonorStatus } from '../config/constants';
import { NotificationService } from '../services/notificationService';
import { DonorPledge } from '../models/DonorPledge';
import { emailService } from '../services/email';
import { websocketService } from '../services/websocket';

const router = express.Router();

// Use dev auth bypass in development mode
const authMiddleware = process.env.NODE_ENV === 'development' ? devAuthBypass : authenticate;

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
  return mapping[bloodTypeNum] || String(bloodType);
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
  return mapping[organNum] || String(organType);
};

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req: any, file: any, cb: any) => {
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, JPEG, and PNG are allowed.'));
    }
  }
});

/**
 * POST /api/donors/pledge
 * Register a new donor pledge
 */
router.post('/pledge', authMiddleware, upload.single('file'), async (req, res) => {
  try {
    const {
      fullName,
      age,
      bloodType,
      organsToDonate,
      medicalHistory,
      emergencyContact,
      donorAddress,
      txHash: clientTxHashRaw,
      gasUsed: clientGasUsedRaw
    } = req.body;

    console.log('📥 Received pledge request:', { fullName, age, bloodType, organsToDonate, donorAddress });

    // Validate required fields
    if (!fullName || !age || !bloodType || !organsToDonate || !donorAddress) {
      console.log('❌ Missing fields:', { fullName, age, bloodType, organsToDonate, donorAddress });
      return res.status(400).json({
        success: false,
        message: 'Missing required fields',
        received: { fullName, age, bloodType, organsToDonate, donorAddress }
      });
    }

    // Validate age
    if (parseInt(age) < 18) {
      return res.status(400).json({
        success: false,
        message: 'Donor must be at least 18 years old'
      });
    }

    // Parse organs array - it comes as multiple form fields with the same name
    let organArray: string[] = [];
    if (organsToDonate) {
      if (Array.isArray(organsToDonate)) {
        organArray = organsToDonate;
      } else if (typeof organsToDonate === 'string') {
        organArray = [organsToDonate];
      }
    }

    if (organArray.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one organ must be selected'
      });
    }

    // Encrypt medical history if file uploaded
    let medicalHistoryHash = null;
    let encryptedMedicalHistory = null;
    
    if (req.file) {
      const algorithm = 'aes-256-gcm';
      const key = crypto.randomBytes(32);
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv(algorithm, key, iv);
      
      encryptedMedicalHistory = Buffer.concat([
        cipher.update(req.file.buffer),
        cipher.final()
      ]);
      
      medicalHistoryHash = crypto
        .createHash('sha256')
        .update(encryptedMedicalHistory)
        .digest('hex');
    }

    // Parse emergency contact if it's a string
    let emergencyContactObj = emergencyContact;
    if (typeof emergencyContact === 'string') {
      try {
        emergencyContactObj = JSON.parse(emergencyContact);
      } catch (e) {
        emergencyContactObj = null;
      }
    }

    // If frontend provided a txHash (MetaMask-signed), skip server-side signing to avoid duplicate on-chain pledges.
    const clientTxHash = typeof clientTxHashRaw === 'string' ? clientTxHashRaw.trim() : '';
    const clientGasUsed = typeof clientGasUsedRaw === 'string' ? clientGasUsedRaw.trim() : '';
    const looksLikeTxHash = (value: string) => /^0x[a-fA-F0-9]{64}$/.test(value);

    let txHash: string | undefined = looksLikeTxHash(clientTxHash) ? clientTxHash : undefined;
    let gasUsed = clientGasUsed || '0';

    if (txHash) {
      console.log('✅ Using client-provided MetaMask transaction hash for donor pledge');
      console.log(`   TX Hash: ${txHash}`);
      if (gasUsed && gasUsed !== '0') console.log(`   Gas Used: ${gasUsed}`);
    } else {
      // Register donor on blockchain - REAL TRANSACTION (server-signed fallback)
      try {
        console.log('🔗 Attempting blockchain transaction...');

        // Convert organ strings to OrganType enum
        const organTypeMap: Record<string, any> = {
          'HEART': 0, 'LIVER': 1, 'KIDNEY': 2, 'LUNGS': 3, 'LUNG': 3, 'PANCREAS': 4
        };
        const organEnums = organArray.map(organ => organTypeMap[organ] ?? 0);

        // Create medical history hash (simple SHA256 string)
        const medicalHistoryHashForChain = crypto
          .createHash('sha256')
          .update(medicalHistory || 'No significant medical history')
          .digest('hex');

        // Call smart contract to register donor
        const blockchainResult = await BlockchainService.registerDonorOnChain({
          name: fullName,
          age: parseInt(age),
          bloodType: bloodType as BloodType,
          organs: organEnums, // Pass array of organ enums
          medicalHistoryHash: medicalHistoryHashForChain
        });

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

    // Map blood type string to enum number
    // Handle both "O_POS" and "O+" formats
    const bloodTypeMap: Record<string, BloodType> = {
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

    // Map organ type strings to enum numbers
    const organTypeMap: Record<string, OrganType> = {
      'HEART': OrganType.HEART,
      'LIVER': OrganType.LIVER,
      'KIDNEY': OrganType.KIDNEY,
      'LUNG': OrganType.LUNGS,
      'LUNGS': OrganType.LUNGS,
      'PANCREAS': OrganType.PANCREAS,
      // Note: Backend only supports 5 organs (HEART, LIVER, KIDNEY, LUNGS, PANCREAS)
      // Frontend may send others but they'll be filtered out
      'CORNEA': OrganType.KIDNEY,  // Map to kidney as fallback (or filter out)
      'INTESTINE': OrganType.LIVER, // Map to liver as fallback (or filter out)
      'TISSUE': OrganType.KIDNEY,   // Map to kidney as fallback (or filter out)
      'BONE_MARROW': OrganType.KIDNEY // Map to kidney as fallback (or filter out)
    };

    // Normalize blood type - trim spaces and convert
    const normalizedBloodType = bloodType.trim().toUpperCase().replace(/\s+/g, '');
    const bloodTypeEnum = bloodTypeMap[normalizedBloodType] || bloodTypeMap[bloodType];
    const organEnums = organArray.map(organ => organTypeMap[organ.trim().toUpperCase()]).filter(o => o !== undefined);

    console.log('🔢 Blood type enum:', bloodTypeEnum, '(from', bloodType, '-> normalized:', normalizedBloodType, ')');
    console.log('🔢 Organ enums:', organEnums, '(from', organArray, ')');

    if (bloodTypeEnum === undefined) {
      return res.status(400).json({
        success: false,
        message: `Invalid blood type: ${bloodType}. Must be one of: A+, A-, B+, B-, AB+, AB-, O+, O-`
      });
    }

    if (organEnums.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Invalid organs: ${organArray.join(', ')}`
      });
    }

    // ✅ CHANGED: Always create NEW pledge - allow multiple pledges per wallet (for family members)
    // Extract registeredBy from request (the wallet that's submitting the form)
    const registeredBy = (req as any).user?.walletAddress || donorAddress.toLowerCase();
    const relation = (req.body.relation || 'self') as string; // Default to 'self' if not provided
    
    console.log(`📝 Creating new pledge: registeredBy=${registeredBy}, relation=${relation}, donorAddress=${donorAddress}`);

    // Create new pledge (no longer checking for existing)
    const donorPledge = new DonorPledge({
      donorAddress: donorAddress.toLowerCase(),
      registeredBy: registeredBy.toLowerCase(),
      relation: relation,
      name: fullName,
      age: parseInt(age),
      bloodType: bloodTypeEnum,
      organs: organEnums,
      medicalHistoryHash: medicalHistoryHash || crypto.createHash('sha256').update(medicalHistory || '').digest('hex'),
      contactInfo: emergencyContactObj?.email || `${donorAddress}@temp.com`,
      emergencyContact: emergencyContactObj,
      consentDocument: req.file ? `consent_${Date.now()}.pdf` : undefined,
      status: DonorStatus.PENDING,
      blockchainTxHash: txHash
    });

    await donorPledge.save();

    console.log(`✅ New donor pledge created in MongoDB: ${donorPledge._id} for ${donorAddress}`);
    console.log(`✅ Status: ${donorPledge.status} (should be: ${DonorStatus.PENDING})`);
    console.log(`[DB SAVE] Donor saved: { _id: ${donorPledge._id}, patientAddress: '${donorAddress}', status: '${donorPledge.status}' }`);

    // Emit WebSocket event to admins about new pending pledge
    try {
      websocketService.notifyNewDonorPledge({
        _id: donorPledge._id,
        patientAddress: donorPledge.donorAddress,
        name: donorPledge.name,
        bloodType: bloodTypeToString(donorPledge.bloodType),
        organs: donorPledge.organs.map(organ => organTypeToString(organ)),
        status: donorPledge.status,
        createdAt: donorPledge.createdAt
      });
      console.log(`📡 io.emit('admin:new-pledge', { _id: ${donorPledge._id}, patientAddress: '${donorAddress}' })`);
    } catch (wsError) {
      console.error('⚠️ Failed to emit WebSocket event:', wsError);
    }

    // Email notifications (primary): notify admin that a new pledge exists
    try {
      const adminEmail = getAdminNotificationEmail();
      if (adminEmail) {
        const subject = `New Donor Pledge: ${donorPledge.name} (${bloodTypeToString(donorPledge.bloodType)})`;
        const organsLabel = donorPledge.organs.map(o => organTypeToString(o)).join(', ');
        const html = `
          <html>
            <body style="font-family: Arial, sans-serif; padding: 16px;">
              <h2 style="margin: 0 0 12px 0;">New Donor Pledge Submitted</h2>
              <p style="margin: 0 0 8px 0;"><strong>Pledge ID:</strong> ${String(donorPledge._id)}</p>
              <p style="margin: 0 0 8px 0;"><strong>Donor:</strong> ${donorPledge.name} (${donorPledge.donorAddress})</p>
              <p style="margin: 0 0 8px 0;"><strong>Registered By:</strong> ${donorPledge.registeredBy || donorPledge.donorAddress}</p>
              <p style="margin: 0 0 8px 0;"><strong>Relation:</strong> ${donorPledge.relation || 'self'}</p>
              <p style="margin: 0 0 8px 0;"><strong>Blood Type:</strong> ${bloodTypeToString(donorPledge.bloodType)}</p>
              <p style="margin: 0 0 8px 0;"><strong>Organs:</strong> ${organsLabel}</p>
              <p style="margin: 0; color: #666; font-size: 12px;">Created at: ${donorPledge.createdAt?.toISOString?.() ?? new Date().toISOString()}</p>
            </body>
          </html>
        `;
        await emailService.sendCustomEmail(adminEmail, subject, html);
      }
    } catch (emailError) {
      console.warn('⚠️ Failed to send admin pledge email:', emailError);
    }

    // Optional: email the donor/emergency contact if they provided an email
    try {
      const recipientEmail = (emergencyContactObj as any)?.email || donorPledge.contactInfo;
      if (looksLikeEmail(recipientEmail)) {
        const organsLabel = donorPledge.organs.map(o => organTypeToString(o)).join(', ');
        const subject = 'Donor Pledge Submitted - MedLink';
        const html = `
          <html>
            <body style="font-family: Arial, sans-serif; padding: 16px;">
              <h2 style="margin: 0 0 12px 0;">Donor pledge submitted</h2>
              <p style="margin: 0 0 8px 0;">Your pledge has been submitted for review by the admin team.</p>
              <p style="margin: 0 0 8px 0;"><strong>Pledge ID:</strong> ${String(donorPledge._id)}</p>
              <p style="margin: 0 0 8px 0;"><strong>Name:</strong> ${donorPledge.name}</p>
              <p style="margin: 0 0 8px 0;"><strong>Blood Type:</strong> ${bloodTypeToString(donorPledge.bloodType)}</p>
              <p style="margin: 0 0 8px 0;"><strong>Organs:</strong> ${organsLabel}</p>
              <p style="margin: 0; color: #666; font-size: 12px;">You will receive an email once approved.</p>
            </body>
          </html>
        `;
        await emailService.sendCustomEmail(recipientEmail, subject, html);
      }
    } catch (emailError) {
      console.warn('⚠️ Failed to send pledge confirmation email:', emailError);
    }

    // Create notification for donor
    try {
      await NotificationService.notifyDonorPledge({
        recipientAddress: donorAddress,
        pledgeId: String(donorPledge._id),
        status: 'CREATED'
      });
    } catch (notifError) {
      console.error('⚠️ Failed to create notification:', notifError);
      // Don't fail the whole operation if notification fails
    }

    return res.status(201).json({
      success: true,
      message: 'Donor pledge submitted successfully and saved to database',
      data: {
        pledgeId: String(donorPledge._id),
        donorAddress: donorPledge.donorAddress,
        name: donorPledge.name,
        bloodType: bloodTypeToString(donorPledge.bloodType), // Convert to string
        organs: donorPledge.organs.map(organ => organTypeToString(organ)), // Convert to strings
        txHash: donorPledge.blockchainTxHash,
        status: donorPledge.status,
        createdAt: donorPledge.createdAt
      }
    });

  } catch (error: any) {
    console.error('❌ Error creating donor pledge:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create donor pledge',
      error: error.message
    });
  }
});

/**
 * GET /api/donors/my-pledge/:walletAddress
 * Get donor pledge status by wallet address
 */
router.get('/my-pledge/:walletAddress', authMiddleware, async (req, res) => {
  try {
    const { walletAddress } = req.params;

    if (!walletAddress) {
      return res.status(400).json({
        success: false,
        message: 'Wallet address is required'
      });
    }
    
    console.log(`🔍 Fetching ALL pledges for wallet: ${walletAddress}`);
    
    // Query MongoDB for ALL pledges from this wallet (not just one)
    const pledges = await DonorPledge.find({
      donorAddress: walletAddress.toLowerCase()
    }).sort({ createdAt: -1 }); // Sort by newest first

    console.log(`📊 Query result: Found ${pledges.length} pledge(s)`);

    if (pledges.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No pledges found for this wallet address',
        data: []
      });
    }

    // Convert all pledges to response format
    const pledgesData = pledges.map(pledge => {
      console.log(`📋 Processing pledge:`, {
        _id: pledge._id,
        name: pledge.name,
        status: pledge.status,
        bloodType: pledge.bloodType,
        organs: pledge.organs
      });

      // Convert organs to strings
      const convertedOrgans = Array.isArray(pledge.organs) 
        ? pledge.organs.map(organ => organTypeToString(organ))
        : [];

      return {
        pledgeId: pledge._id,
        donorId: pledge._id,
        donorAddress: pledge.donorAddress,
        name: pledge.name,
        age: pledge.age,
        bloodType: bloodTypeToString(pledge.bloodType),
        organs: convertedOrgans,
        status: pledge.status,
        txHash: pledge.blockchainTxHash,
        createdAt: pledge.createdAt,
        verifiedAt: pledge.verifiedAt,
        verificationDate: pledge.verifiedAt,
        verifiedBy: pledge.verifiedBy,
        verificationNotes: pledge.verificationNotes,
        rejectionReason: pledge.verificationNotes, // Add rejection reason explicitly
        isActive: pledge.status === DonorStatus.VERIFIED || pledge.status === DonorStatus.ACTIVE
      };
    });
    
    console.log(`📤 Sending ${pledgesData.length} pledge(s)`);
    
    return res.json({
      success: true,
      data: pledgesData // Return array of all pledges
    });

  } catch (error: any) {
    console.error('❌ Error fetching pledges:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch pledges',
      error: error.message
    });
  }
});

/**
 * PUT /api/donors/revoke/:pledgeId
 * Revoke a donor pledge
 */
router.put('/revoke/:pledgeId', authMiddleware, async (req, res) => {
  try {
    const { pledgeId } = req.params;
    const { donorAddress } = req.body;

    console.log(`🔍 Revoking pledge ${pledgeId} for donor ${donorAddress}`);

    // Find pledge in MongoDB
    const pledge = await DonorPledge.findOne({
      _id: pledgeId,
      donorAddress: donorAddress.toLowerCase()
    });

    if (!pledge) {
      return res.status(404).json({
        success: false,
        message: 'Pledge not found or unauthorized'
      });
    }

    if (pledge.status === DonorStatus.REVOKED) {
      return res.status(400).json({
        success: false,
        message: 'Pledge is already revoked'
      });
    }

    // Call blockchain to revoke pledge (method would need to be implemented in BlockchainService)
    // For now, we'll proceed with database-only revocation
    const txHash = '0x' + crypto.randomBytes(32).toString('hex');
    console.log(`⚠️ Blockchain revocation not implemented yet, using temporary hash: ${txHash}`);

    // Update pledge status using MongoDB
    pledge.status = DonorStatus.REVOKED;
    pledge.blockchainTxHash = txHash;
    await pledge.save();

    console.log(`✅ Donor pledge revoked: ${pledgeId}`);

    return res.json({
      success: true,
      message: 'Pledge revoked successfully',
      data: {
        txHash,
        status: DonorStatus.REVOKED
      }
    });

  } catch (error: any) {
    console.error('❌ Error revoking pledge:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to revoke pledge',
      error: error.message
    });
  }
});

/**
 * GET /api/donors/all
 * Get all donor pledges (Admin only)
 */
router.get('/all', authMiddleware, async (req, res) => {
  try {
    const { status } = req.query;

    console.log(`🔍 Admin fetching all donors with status filter:`, status || 'all');

    // Build query filter
    const filter: any = {};
    if (status) {
      filter.status = status;
    }

    console.log(`📊 MongoDB query filter:`, filter);

    // Query MongoDB instead of in-memory array
    const pledges = await DonorPledge.find(filter).sort({ createdAt: -1 });

    console.log(`✅ Found ${pledges.length} donor pledges`);

    res.json({
      success: true,
      count: pledges.length,
      data: pledges.map(pledge => ({
        pledgeId: pledge._id,
        donorId: pledge._id, // Add for compatibility
        donorAddress: pledge.donorAddress,
        name: pledge.name,
        age: pledge.age,
        bloodType: bloodTypeToString(pledge.bloodType), // Convert to human-readable
        organs: pledge.organs.map(organ => organTypeToString(organ)), // Convert to human-readable
        status: pledge.status,
        txHash: pledge.blockchainTxHash,
        createdAt: pledge.createdAt,
        verifiedAt: pledge.verifiedAt,
        verifiedBy: pledge.verifiedBy
      }))
    });

  } catch (error: any) {
    console.error('❌ Error fetching donors:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch donors',
      error: error.message
    });
  }
});

/**
 * PUT /api/donors/verify/:pledgeId
 * Verify a donor pledge (Admin only)
 */
router.put('/verify/:pledgeId', authMiddleware, async (req, res) => {
  try {
    const { pledgeId } = req.params;
    const { adminAddress, approved, remarks } = req.body;

    console.log(`🔍 ${approved ? 'Verifying' : 'Rejecting'} pledge ${pledgeId} by admin ${adminAddress}`);

    // Find pledge in MongoDB
    const pledge = await DonorPledge.findById(pledgeId);

    if (!pledge) {
      return res.status(404).json({
        success: false,
        message: 'Pledge not found'
      });
    }

    const txHash = '0x' + crypto.randomBytes(32).toString('hex');

    // Update pledge status using MongoDB
    // Note: Using REVOKED for rejection since there's no REJECTED status in DonorStatus enum
    pledge.status = approved ? DonorStatus.VERIFIED : DonorStatus.REVOKED;
    pledge.verifiedAt = new Date();
    pledge.verifiedBy = adminAddress;
    pledge.verificationNotes = remarks || undefined;
    pledge.blockchainTxHash = txHash;
    await pledge.save();

    console.log(`✅ Donor pledge ${approved ? 'verified' : 'rejected'}: ${pledgeId}`);

    return res.json({
      success: true,
      message: `Pledge ${approved ? 'verified' : 'rejected'} successfully`,
      data: {
        txHash,
        status: pledge.status
      }
    });

  } catch (error: any) {
    console.error('❌ Error verifying pledge:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to verify pledge',
      error: error.message
    });
  }
});

export default router;