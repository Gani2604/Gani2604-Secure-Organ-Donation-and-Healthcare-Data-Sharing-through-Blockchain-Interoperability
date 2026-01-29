import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { authenticate } from '../middleware/auth';
import { devAuthBypass } from '../middleware/devAuth';
import { BlockchainService } from '../utils/blockchain';
import { websocketService } from '../services/websocket';
import { emailService } from '../services/email';
import { User } from '../models/User';
import { logger } from '../utils/logger';

const router = express.Router();

// Use dev auth bypass in development mode
const authMiddleware = process.env.NODE_ENV === 'development' ? devAuthBypass : authenticate;

// Configure multer for medical records
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB limit
  fileFilter: (req: any, file: any, cb: any) => {
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'application/dicom' // Medical imaging format
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, JPEG, PNG, and DICOM are allowed.'));
    }
  }
});

// In-memory storage
const ehrRecords: any[] = [];
const consentRecords: any[] = [];
let recordIdCounter = 1;
let consentIdCounter = 1;

/**
 * POST /api/ehr/upload
 * Upload a new medical record
 */
router.post('/upload', authMiddleware, upload.single('file'), async (req, res): Promise<any> => {
  try {
    const {
      patientAddress,
      recordType,
      description,
      doctorAddress,
      hospitalName,
      dateOfRecord
    } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    if (!patientAddress || !recordType || !doctorAddress) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }

    // Encrypt the file
    const algorithm = 'aes-256-gcm';
    const key = crypto.randomBytes(32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    
    const encryptedFile = Buffer.concat([
      cipher.update(req.file.buffer),
      cipher.final()
    ]);

    const authTag = cipher.getAuthTag();

    // Create file hash
    const fileHash = crypto
      .createHash('sha256')
      .update(encryptedFile)
      .digest('hex');

    // Anchor record hash on-chain via EHRRegistry
    const { txHash } = await BlockchainService.anchorEHRHashOnChain({
      patientAddress,
      dataHash: fileHash,
      recordType: recordType,
      // For now default to patient private key from env; advanced: pass doctor PK when uploading as doctor
      uploaderPrivateKey: process.env.PATIENT_PRIVATE_KEY
    });
    const recordId = `EHR-${Date.now()}-${recordIdCounter}`;

    const record = {
      id: recordIdCounter++,
      recordId,
      patientAddress: patientAddress.toLowerCase(),
      doctorAddress: doctorAddress.toLowerCase(),
      recordType, // 'lab_report', 'prescription', 'scan', 'diagnosis', 'other'
      description,
      hospitalName,
      dateOfRecord: dateOfRecord || new Date().toISOString(),
      fileName: req.file.originalname,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      encryptedFile: encryptedFile.toString('base64'),
      encryptionKey: key.toString('base64'),
      encryptionIv: iv.toString('base64'),
      encryptionTag: authTag.toString('base64'),
      fileHash,
      txHash,
      isVerified: false,
      uploadedAt: new Date().toISOString()
    };

    ehrRecords.push(record);

    console.log(`✅ Medical record uploaded: ${recordId} for ${patientAddress}`);

    return res.status(201).json({
      success: true,
      message: 'Medical record uploaded successfully',
      data: {
        recordId: record.recordId,
        fileHash: record.fileHash,
        txHash: record.txHash
      }
    });

  } catch (error: any) {
    console.error('❌ Error uploading medical record:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload medical record',
      error: error.message
    });
  }
});

/**
 * GET /api/ehr/records/:patientAddress
 * Get all medical records for a patient
 */
router.get('/records/:patientAddress', authMiddleware, async (req, res): Promise<any> => {
  try {
    const { patientAddress } = req.params;

    const records = ehrRecords.filter(
      r => r.patientAddress.toLowerCase() === patientAddress?.toLowerCase()
    );

    return res.json({
      success: true,
      count: records.length,
      data: records.map(({ encryptedFile, encryptionKey, encryptionIv, encryptionTag, ...rest }) => ({
        ...rest,
        canDecrypt: true
      }))
    });

  } catch (error: any) {
    console.error('❌ Error fetching records:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch records',
      error: error.message
    });
  }
});

/**
 * GET /api/ehr/record/:recordId
 * Get a specific record with decryption capability
 */
router.get('/record/:recordId', authMiddleware, async (req, res): Promise<any> => {
  try {
    const { recordId } = req.params;
    const { includeFile } = req.query;

    const record = ehrRecords.find(r => r.recordId === recordId);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Record not found'
      });
    }

    if (includeFile === 'true') {
      // Decrypt and send file
      const algorithm = 'aes-256-gcm';
      const key = Buffer.from(record.encryptionKey, 'base64');
      const iv = Buffer.from(record.encryptionIv, 'base64');
      const authTag = Buffer.from(record.encryptionTag, 'base64');
      
      const decipher = crypto.createDecipheriv(algorithm, key, iv);
      decipher.setAuthTag(authTag);

      const encryptedData = Buffer.from(record.encryptedFile, 'base64');
      const decryptedFile = Buffer.concat([
        decipher.update(encryptedData),
        decipher.final()
      ]);

      res.setHeader('Content-Type', record.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${record.fileName}"`);
      return res.send(decryptedFile);
    } else {
      const { encryptedFile, encryptionKey, encryptionIv, encryptionTag, ...rest } = record;
      return res.json({
        success: true,
        data: rest
      });
    }

  } catch (error: any) {
    console.error('❌ Error fetching record:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch record',
      error: error.message
    });
  }
});

/**
 * POST /api/ehr/consent/grant
 * Grant access to medical records
 */
router.post('/consent/grant', authMiddleware, async (req, res): Promise<any> => {
  try {
    const {
      patientAddress,
      granteeAddress,
      recordIds, // Array of specific record IDs, or 'all'
      expiresAt,
      purpose
    } = req.body;

    if (!patientAddress || !granteeAddress) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }

    const consentId = `CONSENT-${Date.now()}-${consentIdCounter}`;

    // Chain consent grant (patient signature)
    const { txHash } = await BlockchainService.grantEHRConsentOnChain({
      doctorAddress: granteeAddress,
      purpose: purpose || 'EHR access',
      patientPrivateKey: process.env.PATIENT_PRIVATE_KEY
    });

    const consent = {
      id: consentIdCounter++,
      consentId,
      patientAddress: patientAddress.toLowerCase(),
      granteeAddress: granteeAddress.toLowerCase(),
      recordIds: recordIds || 'all',
      grantedAt: new Date().toISOString(),
      expiresAt: expiresAt || null,
      isActive: true,
      txHash
    };

    consentRecords.push(consent);

    console.log(`✅ Consent granted: ${consentId} to ${granteeAddress}`);

    // Send real-time notification to doctor
    websocketService.notifyConsentGranted(
      granteeAddress.toLowerCase(),
      patientAddress.toLowerCase(),
      'Patient'
    );

    // Send email notification to doctor if email exists
    try {
      const doctor = await User.findOne({ 
        walletAddress: granteeAddress.toLowerCase()
      });
      
      if (doctor && doctor.email) {
        await emailService.sendConsentGrantedEmail(
          doctor.email,
          doctor.name || 'Doctor',
          'Patient'
        );
        logger.info(`Consent granted email sent to doctor ${doctor.email}`);
      }
    } catch (emailError) {
      logger.warn(`Failed to send consent granted email: ${emailError}`);
      // Continue even if email fails
    }

    res.status(201).json({
      success: true,
      message: 'Consent granted successfully',
      data: {
        consentId: consent.consentId,
        txHash: consent.txHash
      }
    });

  } catch (error: any) {
    console.error('❌ Error granting consent:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to grant consent',
      error: error.message
    });
  }
});

/**
 * GET /api/ehr/consent/:patientAddress
 * Get all consents for a patient
 */
router.get('/consent/:patientAddress', authMiddleware, async (req, res): Promise<any> => {
  try {
    const { patientAddress } = req.params;

    const consents = consentRecords.filter(
      c => c.patientAddress.toLowerCase() === patientAddress?.toLowerCase() &&
           c.isActive
    );

    return res.json({
      success: true,
      count: consents.length,
      data: consents
    });

  } catch (error: any) {
    console.error('❌ Error fetching consents:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch consents',
      error: error.message
    });
  }
});

/**
 * PUT /api/ehr/consent/revoke/:consentId
 * Revoke access consent
 */
router.put('/consent/revoke/:consentId', authMiddleware, async (req, res): Promise<any> => {
  try {
    const { consentId } = req.params;
    const { patientAddress, granteeAddress } = req.body;

    const consentIndex = consentRecords.findIndex(
      c => c.consentId === consentId &&
           c.patientAddress.toLowerCase() === patientAddress.toLowerCase()
    );

    if (consentIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Consent not found or unauthorized'
      });
    }

    // Chain revoke consent (patient signature)
    const { txHash } = await BlockchainService.revokeEHRConsentOnChain({
      doctorAddress: granteeAddress || consentRecords[consentIndex].granteeAddress,
      patientPrivateKey: process.env.PATIENT_PRIVATE_KEY
    });

    consentRecords[consentIndex].isActive = false;
    consentRecords[consentIndex].revokedAt = new Date().toISOString();
    consentRecords[consentIndex].revokeTxHash = txHash;

    console.log(`✅ Consent revoked: ${consentId}`);

    return res.json({
      success: true,
      message: 'Consent revoked successfully',
      txHash
    });

  } catch (error: any) {
    console.error('❌ Error revoking consent:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to revoke consent',
      error: error.message
    });
  }
});

/**
 * PUT /api/ehr/verify/:recordId
 * Verify a medical record (Doctor/Admin only)
 */
router.put('/verify/:recordId', authMiddleware, async (req, res): Promise<any> => {
  try {
    const { recordId } = req.params;
    const { verifiedBy } = req.body;

    const recordIndex = ehrRecords.findIndex(r => r.recordId === recordId);

    if (recordIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Record not found'
      });
    }

    ehrRecords[recordIndex].isVerified = true;
    ehrRecords[recordIndex].verifiedBy = verifiedBy;
    ehrRecords[recordIndex].verifiedAt = new Date().toISOString();

    console.log(`✅ Record verified: ${recordId}`);

    return res.json({
      success: true,
      message: 'Record verified successfully'
    });

  } catch (error: any) {
    console.error('❌ Error verifying record:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify record',
      error: error.message
    });
  }
});

/**
 * GET /api/ehr/all
 * Get all EHR records (Admin/Debug)
 */
router.get('/all', authMiddleware, async (req, res): Promise<any> => {
  try {
    return res.json({
      success: true,
      count: ehrRecords.length,
      data: ehrRecords.map(({ encryptedFile, encryptionKey, encryptionIv, encryptionTag, ...rest }) => ({
        ...rest,
        fileSizeKB: rest.fileSize ? Math.round(rest.fileSize / 1024) : 0
      }))
    });
  } catch (error: any) {
    console.error('❌ Error fetching all records:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch records',
      error: error.message
    });
  }
});

export default router;
