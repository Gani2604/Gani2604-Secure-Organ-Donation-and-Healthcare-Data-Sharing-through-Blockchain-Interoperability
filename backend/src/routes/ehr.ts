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
import { EHRUploadRecord } from '../models/EHRUploadRecord';
import { EHRConsent } from '../models/EHRConsent';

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

const isConsentExpired = (expiresAt?: string | null) => {
  if (!expiresAt) return false;
  const expires = new Date(expiresAt).getTime();
  if (Number.isNaN(expires)) return false;
  return expires <= Date.now();
};

const isTxHash = (value?: string) => typeof value === 'string' && /^0x[a-fA-F0-9]{64}$/.test(value.trim());

const extractOnChainEhrHash = (details: any): string | null => {
  if (!details) return null;

  const functionArgs = details.functionArgs || {};
  const fromFunction =
    functionArgs._dataHash ||
    functionArgs.dataHash ||
    functionArgs._newDataHash ||
    functionArgs.newDataHash;

  if (typeof fromFunction === 'string' && fromFunction.trim()) {
    return fromFunction.trim();
  }

  const events = Array.isArray(details.decodedEvents) ? details.decodedEvents : [];
  for (const event of events) {
    if (!event || event.contract !== 'EHRRegistry' || !event.args) continue;
    const hashFromEvent = event.args.dataHash || event.args.newDataHash;
    if (typeof hashFromEvent === 'string' && hashFromEvent.trim()) {
      return hashFromEvent.trim();
    }
  }

  return null;
};

const computeEhrIntegrity = async (record: any) => {
  const encryptedBuffer = Buffer.from(String(record.encryptedFile || ''), 'base64');
  const recomputedHash = crypto.createHash('sha256').update(encryptedBuffer).digest('hex');
  const storedHash = String(record.fileHash || '').trim();
  const txHash = String(record.txHash || '').trim();

  const matchesStoredHash = !!storedHash && recomputedHash === storedHash;
  let onChainHash: string | null = null;
  let matchesOnChainHash: boolean | null = null;

  if (isTxHash(txHash)) {
    const txDetails = await BlockchainService.getTransactionDetails(txHash);
    onChainHash = extractOnChainEhrHash(txDetails);
    if (onChainHash) {
      matchesOnChainHash = recomputedHash === onChainHash;
    }
  }

  let status: 'verified' | 'mismatch' | 'unknown' = 'unknown';
  if (!matchesStoredHash || matchesOnChainHash === false) {
    status = 'mismatch';
  } else if (matchesStoredHash && matchesOnChainHash === true) {
    status = 'verified';
  }

  return {
    status,
    matchesStoredHash,
    matchesOnChainHash,
    recomputedHash,
    storedHash: storedHash || null,
    onChainHash,
    txHash: txHash || null,
    checkedAt: new Date().toISOString()
  };
};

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
      dateOfRecord,
      skipAnchor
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
    let txHash = '';
    let anchoredOnChain = false;
    const shouldSkipAnchor =
      skipAnchor === true ||
      skipAnchor === 'true' ||
      skipAnchor === '1' ||
      skipAnchor === 1;

    if (shouldSkipAnchor) {
      logger.info('✅ Skipping server-side blockchain anchoring (client will anchor via MetaMask)');
    } else {
      try {
        const anchored = await BlockchainService.anchorEHRHashOnChain({
          patientAddress,
          dataHash: fileHash,
          recordType: recordType,
          // For now default to patient private key from env; advanced: pass doctor PK when uploading as doctor
          uploaderPrivateKey: process.env.PATIENT_PRIVATE_KEY
        });
        txHash = anchored.txHash;
        anchoredOnChain = true;
      } catch (e: any) {
        const isDev = (process.env.NODE_ENV || 'development') === 'development';
        if (!isDev) throw e;
        logger.warn('⚠️ DEV MODE: Blockchain anchoring failed; saving EHR off-chain only');
        logger.warn(e?.message || e);
      }
    }
    const recordId = `EHR-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

    const record = await EHRUploadRecord.create({
      recordId,
      patientAddress: patientAddress.toLowerCase(),
      doctorAddress: doctorAddress.toLowerCase(),
      recordType, // 'lab_report', 'prescription', 'scan', 'diagnosis', 'other'
      description: description || '',
      hospitalName: hospitalName || '',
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
    });

    console.log(`✅ Medical record uploaded: ${recordId} for ${patientAddress}`);

    return res.status(201).json({
      success: true,
      message: 'Medical record uploaded successfully',
      data: {
        recordId: record.recordId,
        fileHash: record.fileHash,
        txHash: record.txHash,
        anchoredOnChain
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
 * PUT /api/ehr/record/:recordId/tx
 * Attach/update a blockchain txHash for an already uploaded record
 * (Used when the client anchors via MetaMask after upload)
 */
router.put('/record/:recordId/tx', authMiddleware, async (req, res): Promise<any> => {
  try {
    const { recordId } = req.params;
    const { txHash } = req.body as { txHash?: string };

    if (!recordId) {
      return res.status(400).json({ success: false, message: 'recordId is required' });
    }

    const normalizedTxHash = typeof txHash === 'string' ? txHash.trim() : '';
    if (!/^0x[a-fA-F0-9]{64}$/.test(normalizedTxHash)) {
      return res.status(400).json({ success: false, message: 'Invalid txHash' });
    }

    const record = await EHRUploadRecord.findOne({ recordId }).lean();
    if (!record) {
      return res.status(404).json({ success: false, message: 'Record not found' });
    }

    const requester = String((req as any).user?.walletAddress || '').toLowerCase();
    const requesterRole = String((req as any).user?.role || '').toLowerCase();
    const isAdmin = requesterRole === 'admin';

    if (!isAdmin && requester && requester !== String(record.patientAddress || '').toLowerCase()) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this record' });
    }

    const updated = await EHRUploadRecord.findOneAndUpdate(
      { recordId },
      { txHash: normalizedTxHash },
      { new: true }
    ).lean();

    return res.json({
      success: true,
      message: 'Transaction hash attached',
      data: {
        recordId,
        txHash: updated?.txHash
      }
    });
  } catch (error: any) {
    console.error('❌ Error attaching EHR tx hash:', error);
    return res.status(500).json({ success: false, message: 'Failed to attach tx hash', error: error.message });
  }
});

/**
 * GET /api/ehr/records/:patientAddress
 * Get all medical records for a patient
 */
router.get('/records/:patientAddress', authMiddleware, async (req, res): Promise<any> => {
  try {
    const { patientAddress } = req.params;

    const normalizedAddress = patientAddress?.toLowerCase();
    const records = await EHRUploadRecord.find({ patientAddress: normalizedAddress })
      .sort({ uploadedAt: -1 })
      .lean();

    const recordsWithIntegrity = await Promise.all(
      records.map(async (r: any) => {
        const {
          _id,
          encryptedFile,
          encryptionKey,
          encryptionIv,
          encryptionTag,
          ...rest
        } = r;

        const integrity = await computeEhrIntegrity(r);

        return {
          id: String(_id),
          ...rest,
          canDecrypt: true,
          integrity
        };
      })
    );

    return res.json({
      success: true,
      count: recordsWithIntegrity.length,
      data: recordsWithIntegrity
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

    const record = await EHRUploadRecord.findOne({ recordId }).lean();

    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Record not found'
      });
    }

    const integrity = await computeEhrIntegrity(record);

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
      res.setHeader('X-EHR-Integrity-Status', integrity.status);
      res.setHeader('X-EHR-Integrity-Matches-Stored', String(integrity.matchesStoredHash));
      res.setHeader('X-EHR-Integrity-Matches-OnChain', String(integrity.matchesOnChainHash));
      return res.send(decryptedFile);
    } else {
      const { encryptedFile, encryptionKey, encryptionIv, encryptionTag, _id, ...rest } = record as any;
      return res.json({
        success: true,
        data: {
          id: String(_id),
          ...rest,
          integrity
        }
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

    const normalizedPatient = patientAddress.toLowerCase();
    const normalizedDoctor = granteeAddress.toLowerCase();

    // If an active, unexpired consent already exists, return it
    const existing = await EHRConsent.findOne({
      patientAddress: normalizedPatient,
      doctorAddress: normalizedDoctor,
      isActive: true
    }).lean();

    if (existing && !isConsentExpired(existing.expiresAt)) {
      return res.status(200).json({
        success: true,
        message: 'Consent already granted',
        consent: existing
      });
    }

    // If an active consent exists but is expired, mark it inactive
    if (existing && isConsentExpired(existing.expiresAt)) {
      await EHRConsent.updateOne(
        { consentId: existing.consentId },
        { $set: { isActive: false, revokedAt: new Date().toISOString() } }
      );
    }

    const consentId = `CONSENT-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

    // Chain consent grant (patient signature) - Skip in dev mode if private key mismatch
    let txHash = 'DEV_MODE_SKIP';
    
    try {
      const result = await BlockchainService.grantEHRConsentOnChain({
        doctorAddress: granteeAddress,
        purpose: purpose || 'EHR access',
        patientPrivateKey: process.env.PATIENT_PRIVATE_KEY
      });
      txHash = result.txHash;
    } catch (blockchainError: any) {
      console.warn('⚠️ Blockchain consent grant failed, proceeding with off-chain only:', blockchainError.message);
      // In development, allow off-chain consent even if blockchain fails
      if (process.env.NODE_ENV !== 'development') {
        throw blockchainError;
      }
    }

    const consent = await EHRConsent.create({
      consentId,
      patientAddress: normalizedPatient,
      doctorAddress: normalizedDoctor,
      recordIds: recordIds || 'all',
      grantedAt: new Date().toISOString(),
      expiresAt: expiresAt || null,
      isActive: true,
      txHash
    });

    console.log(`✅ Consent granted: ${consentId} to ${granteeAddress}`);

    // Send real-time notification to doctor
    websocketService.notifyConsentGranted(normalizedDoctor, normalizedPatient, 'Patient');

    // Send email notification to doctor if email exists
    try {
      const doctor = await User.findOne({ 
        walletAddress: granteeAddress.toLowerCase()
      });
      
      if (doctor && doctor.email) {
        const sent = await emailService.sendConsentGrantedEmail(
          doctor.email,
          doctor.name || 'Doctor',
          'Patient'
        );
        if (sent) {
          logger.info(`Consent granted email sent to doctor ${doctor.email}`);
        } else {
          logger.warn(`Consent granted email skipped for doctor ${doctor.email}`);
        }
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

    const normalizedPatient = patientAddress?.toLowerCase();
    const consentsRaw = await EHRConsent.find({
      patientAddress: normalizedPatient,
      isActive: true
    })
      .sort({ grantedAt: -1 })
      .lean();

    // Filter out expired consents and deactivate them
    const expired = consentsRaw.filter(c => isConsentExpired(c.expiresAt));
    if (expired.length) {
      await EHRConsent.updateMany(
        { consentId: { $in: expired.map(e => e.consentId) } },
        { $set: { isActive: false, revokedAt: new Date().toISOString() } }
      );
    }

    const consents = consentsRaw.filter(c => !isConsentExpired(c.expiresAt));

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

    if (!patientAddress) {
      return res.status(400).json({
        success: false,
        message: 'patientAddress is required'
      });
    }

    const normalizedPatient = patientAddress.toLowerCase();
    const consent = await EHRConsent.findOne({
      consentId,
      patientAddress: normalizedPatient,
      isActive: true
    }).lean();

    if (!consent) {
      return res.status(404).json({
        success: false,
        message: 'Consent not found or unauthorized'
      });
    }

    // Chain revoke consent (patient signature) - Skip in dev mode if private key mismatch
    let txHash = 'DEV_MODE_SKIP';
    
    try {
      const result = await BlockchainService.revokeEHRConsentOnChain({
        doctorAddress: granteeAddress || consent.doctorAddress,
        patientPrivateKey: process.env.PATIENT_PRIVATE_KEY
      });
      txHash = result.txHash;
    } catch (blockchainError: any) {
      console.warn('⚠️ Blockchain consent revoke failed, proceeding with off-chain only:', blockchainError.message);
      // In development, allow off-chain revoke even if blockchain fails
      if (process.env.NODE_ENV !== 'development') {
        throw blockchainError;
      }
    }

    await EHRConsent.updateOne(
      { consentId },
      {
        $set: {
          isActive: false,
          revokedAt: new Date().toISOString(),
          revokeTxHash: txHash
        }
      }
    );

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

    const updated = await EHRUploadRecord.updateOne(
      { recordId },
      {
        $set: {
          isVerified: true,
          verifiedBy,
          verifiedAt: new Date().toISOString()
        }
      }
    );

    if (!updated.matchedCount) {
      return res.status(404).json({
        success: false,
        message: 'Record not found'
      });
    }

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
    const records = await EHRUploadRecord.find({}).sort({ uploadedAt: -1 }).lean();
    return res.json({
      success: true,
      count: records.length,
      data: records.map((r: any) => {
        const { _id, encryptedFile, encryptionKey, encryptionIv, encryptionTag, ...rest } = r;
        return {
          id: String(_id),
          ...rest,
          fileSizeKB: rest.fileSize ? Math.round(rest.fileSize / 1024) : 0
        };
      })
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
