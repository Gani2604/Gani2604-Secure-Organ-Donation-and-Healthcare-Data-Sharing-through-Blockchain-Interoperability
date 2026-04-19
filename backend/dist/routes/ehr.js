"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const multer_1 = __importDefault(require("multer"));
const crypto_1 = __importDefault(require("crypto"));
const auth_1 = require("../middleware/auth");
const devAuth_1 = require("../middleware/devAuth");
const blockchain_1 = require("../utils/blockchain");
const websocket_1 = require("../services/websocket");
const email_1 = require("../services/email");
const User_1 = require("../models/User");
const logger_1 = require("../utils/logger");
const EHRUploadRecord_1 = require("../models/EHRUploadRecord");
const EHRConsent_1 = require("../models/EHRConsent");
const router = express_1.default.Router();
const authMiddleware = process.env.NODE_ENV === 'development' ? devAuth_1.devAuthBypass : auth_1.authenticate;
const storage = multer_1.default.memoryStorage();
const upload = (0, multer_1.default)({
    storage,
    limits: { fileSize: 20 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            'application/pdf',
            'image/jpeg',
            'image/png',
            'application/dicom'
        ];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        }
        else {
            cb(new Error('Invalid file type. Only PDF, JPEG, PNG, and DICOM are allowed.'));
        }
    }
});
const isConsentExpired = (expiresAt) => {
    if (!expiresAt)
        return false;
    const expires = new Date(expiresAt).getTime();
    if (Number.isNaN(expires))
        return false;
    return expires <= Date.now();
};
const isTxHash = (value) => typeof value === 'string' && /^0x[a-fA-F0-9]{64}$/.test(value.trim());
const extractOnChainEhrHash = (details) => {
    if (!details)
        return null;
    const functionArgs = details.functionArgs || {};
    const fromFunction = functionArgs._dataHash ||
        functionArgs.dataHash ||
        functionArgs._newDataHash ||
        functionArgs.newDataHash;
    if (typeof fromFunction === 'string' && fromFunction.trim()) {
        return fromFunction.trim();
    }
    const events = Array.isArray(details.decodedEvents) ? details.decodedEvents : [];
    for (const event of events) {
        if (!event || event.contract !== 'EHRRegistry' || !event.args)
            continue;
        const hashFromEvent = event.args.dataHash || event.args.newDataHash;
        if (typeof hashFromEvent === 'string' && hashFromEvent.trim()) {
            return hashFromEvent.trim();
        }
    }
    return null;
};
const computeEhrIntegrity = async (record) => {
    const encryptedBuffer = Buffer.from(String(record.encryptedFile || ''), 'base64');
    const recomputedHash = crypto_1.default.createHash('sha256').update(encryptedBuffer).digest('hex');
    const storedHash = String(record.fileHash || '').trim();
    const txHash = String(record.txHash || '').trim();
    const matchesStoredHash = !!storedHash && recomputedHash === storedHash;
    let onChainHash = null;
    let matchesOnChainHash = null;
    if (isTxHash(txHash)) {
        const txDetails = await blockchain_1.BlockchainService.getTransactionDetails(txHash);
        onChainHash = extractOnChainEhrHash(txDetails);
        if (onChainHash) {
            matchesOnChainHash = recomputedHash === onChainHash;
        }
    }
    let status = 'unknown';
    if (!matchesStoredHash || matchesOnChainHash === false) {
        status = 'mismatch';
    }
    else if (matchesStoredHash && matchesOnChainHash === true) {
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
router.post('/upload', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        const { patientAddress, recordType, description, doctorAddress, hospitalName, dateOfRecord, skipAnchor } = req.body;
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
        const algorithm = 'aes-256-gcm';
        const key = crypto_1.default.randomBytes(32);
        const iv = crypto_1.default.randomBytes(16);
        const cipher = crypto_1.default.createCipheriv(algorithm, key, iv);
        const encryptedFile = Buffer.concat([
            cipher.update(req.file.buffer),
            cipher.final()
        ]);
        const authTag = cipher.getAuthTag();
        const fileHash = crypto_1.default
            .createHash('sha256')
            .update(encryptedFile)
            .digest('hex');
        let txHash = '';
        let anchoredOnChain = false;
        const shouldSkipAnchor = skipAnchor === true ||
            skipAnchor === 'true' ||
            skipAnchor === '1' ||
            skipAnchor === 1;
        if (shouldSkipAnchor) {
            logger_1.logger.info('✅ Skipping server-side blockchain anchoring (client will anchor via MetaMask)');
        }
        else {
            try {
                const anchored = await blockchain_1.BlockchainService.anchorEHRHashOnChain({
                    patientAddress,
                    dataHash: fileHash,
                    recordType: recordType,
                    uploaderPrivateKey: process.env.PATIENT_PRIVATE_KEY
                });
                txHash = anchored.txHash;
                anchoredOnChain = true;
            }
            catch (e) {
                const isDev = (process.env.NODE_ENV || 'development') === 'development';
                if (!isDev)
                    throw e;
                logger_1.logger.warn('⚠️ DEV MODE: Blockchain anchoring failed; saving EHR off-chain only');
                logger_1.logger.warn(e?.message || e);
            }
        }
        const recordId = `EHR-${Date.now()}-${crypto_1.default.randomBytes(4).toString('hex')}`;
        const record = await EHRUploadRecord_1.EHRUploadRecord.create({
            recordId,
            patientAddress: patientAddress.toLowerCase(),
            doctorAddress: doctorAddress.toLowerCase(),
            recordType,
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
    }
    catch (error) {
        console.error('❌ Error uploading medical record:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to upload medical record',
            error: error.message
        });
    }
});
router.put('/record/:recordId/tx', authMiddleware, async (req, res) => {
    try {
        const { recordId } = req.params;
        const { txHash } = req.body;
        if (!recordId) {
            return res.status(400).json({ success: false, message: 'recordId is required' });
        }
        const normalizedTxHash = typeof txHash === 'string' ? txHash.trim() : '';
        if (!/^0x[a-fA-F0-9]{64}$/.test(normalizedTxHash)) {
            return res.status(400).json({ success: false, message: 'Invalid txHash' });
        }
        const record = await EHRUploadRecord_1.EHRUploadRecord.findOne({ recordId }).lean();
        if (!record) {
            return res.status(404).json({ success: false, message: 'Record not found' });
        }
        const requester = String(req.user?.walletAddress || '').toLowerCase();
        const requesterRole = String(req.user?.role || '').toLowerCase();
        const isAdmin = requesterRole === 'admin';
        if (!isAdmin && requester && requester !== String(record.patientAddress || '').toLowerCase()) {
            return res.status(403).json({ success: false, message: 'Not authorized to update this record' });
        }
        const updated = await EHRUploadRecord_1.EHRUploadRecord.findOneAndUpdate({ recordId }, { txHash: normalizedTxHash }, { new: true }).lean();
        return res.json({
            success: true,
            message: 'Transaction hash attached',
            data: {
                recordId,
                txHash: updated?.txHash
            }
        });
    }
    catch (error) {
        console.error('❌ Error attaching EHR tx hash:', error);
        return res.status(500).json({ success: false, message: 'Failed to attach tx hash', error: error.message });
    }
});
router.get('/records/:patientAddress', authMiddleware, async (req, res) => {
    try {
        const { patientAddress } = req.params;
        const normalizedAddress = patientAddress?.toLowerCase();
        const records = await EHRUploadRecord_1.EHRUploadRecord.find({ patientAddress: normalizedAddress })
            .sort({ uploadedAt: -1 })
            .lean();
        const recordsWithIntegrity = await Promise.all(records.map(async (r) => {
            const { _id, encryptedFile, encryptionKey, encryptionIv, encryptionTag, ...rest } = r;
            const integrity = await computeEhrIntegrity(r);
            return {
                id: String(_id),
                ...rest,
                canDecrypt: true,
                integrity
            };
        }));
        return res.json({
            success: true,
            count: recordsWithIntegrity.length,
            data: recordsWithIntegrity
        });
    }
    catch (error) {
        console.error('❌ Error fetching records:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch records',
            error: error.message
        });
    }
});
router.get('/record/:recordId', authMiddleware, async (req, res) => {
    try {
        const { recordId } = req.params;
        const { includeFile } = req.query;
        const record = await EHRUploadRecord_1.EHRUploadRecord.findOne({ recordId }).lean();
        if (!record) {
            return res.status(404).json({
                success: false,
                message: 'Record not found'
            });
        }
        const integrity = await computeEhrIntegrity(record);
        if (includeFile === 'true') {
            const algorithm = 'aes-256-gcm';
            const key = Buffer.from(record.encryptionKey, 'base64');
            const iv = Buffer.from(record.encryptionIv, 'base64');
            const authTag = Buffer.from(record.encryptionTag, 'base64');
            const decipher = crypto_1.default.createDecipheriv(algorithm, key, iv);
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
        }
        else {
            const { encryptedFile, encryptionKey, encryptionIv, encryptionTag, _id, ...rest } = record;
            return res.json({
                success: true,
                data: {
                    id: String(_id),
                    ...rest,
                    integrity
                }
            });
        }
    }
    catch (error) {
        console.error('❌ Error fetching record:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch record',
            error: error.message
        });
    }
});
router.post('/consent/grant', authMiddleware, async (req, res) => {
    try {
        const { patientAddress, granteeAddress, recordIds, expiresAt, purpose } = req.body;
        if (!patientAddress || !granteeAddress) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields'
            });
        }
        const normalizedPatient = patientAddress.toLowerCase();
        const normalizedDoctor = granteeAddress.toLowerCase();
        const existing = await EHRConsent_1.EHRConsent.findOne({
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
        if (existing && isConsentExpired(existing.expiresAt)) {
            await EHRConsent_1.EHRConsent.updateOne({ consentId: existing.consentId }, { $set: { isActive: false, revokedAt: new Date().toISOString() } });
        }
        const consentId = `CONSENT-${Date.now()}-${crypto_1.default.randomBytes(4).toString('hex')}`;
        let txHash = 'DEV_MODE_SKIP';
        try {
            const result = await blockchain_1.BlockchainService.grantEHRConsentOnChain({
                doctorAddress: granteeAddress,
                purpose: purpose || 'EHR access',
                patientPrivateKey: process.env.PATIENT_PRIVATE_KEY
            });
            txHash = result.txHash;
        }
        catch (blockchainError) {
            console.warn('⚠️ Blockchain consent grant failed, proceeding with off-chain only:', blockchainError.message);
            if (process.env.NODE_ENV !== 'development') {
                throw blockchainError;
            }
        }
        const consent = await EHRConsent_1.EHRConsent.create({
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
        websocket_1.websocketService.notifyConsentGranted(normalizedDoctor, normalizedPatient, 'Patient');
        try {
            const doctor = await User_1.User.findOne({
                walletAddress: granteeAddress.toLowerCase()
            });
            if (doctor && doctor.email) {
                const sent = await email_1.emailService.sendConsentGrantedEmail(doctor.email, doctor.name || 'Doctor', 'Patient');
                if (sent) {
                    logger_1.logger.info(`Consent granted email sent to doctor ${doctor.email}`);
                }
                else {
                    logger_1.logger.warn(`Consent granted email skipped for doctor ${doctor.email}`);
                }
            }
        }
        catch (emailError) {
            logger_1.logger.warn(`Failed to send consent granted email: ${emailError}`);
        }
        res.status(201).json({
            success: true,
            message: 'Consent granted successfully',
            data: {
                consentId: consent.consentId,
                txHash: consent.txHash
            }
        });
    }
    catch (error) {
        console.error('❌ Error granting consent:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to grant consent',
            error: error.message
        });
    }
});
router.get('/consent/:patientAddress', authMiddleware, async (req, res) => {
    try {
        const { patientAddress } = req.params;
        const normalizedPatient = patientAddress?.toLowerCase();
        const consentsRaw = await EHRConsent_1.EHRConsent.find({
            patientAddress: normalizedPatient,
            isActive: true
        })
            .sort({ grantedAt: -1 })
            .lean();
        const expired = consentsRaw.filter(c => isConsentExpired(c.expiresAt));
        if (expired.length) {
            await EHRConsent_1.EHRConsent.updateMany({ consentId: { $in: expired.map(e => e.consentId) } }, { $set: { isActive: false, revokedAt: new Date().toISOString() } });
        }
        const consents = consentsRaw.filter(c => !isConsentExpired(c.expiresAt));
        return res.json({
            success: true,
            count: consents.length,
            data: consents
        });
    }
    catch (error) {
        console.error('❌ Error fetching consents:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch consents',
            error: error.message
        });
    }
});
router.put('/consent/revoke/:consentId', authMiddleware, async (req, res) => {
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
        const consent = await EHRConsent_1.EHRConsent.findOne({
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
        let txHash = 'DEV_MODE_SKIP';
        try {
            const result = await blockchain_1.BlockchainService.revokeEHRConsentOnChain({
                doctorAddress: granteeAddress || consent.doctorAddress,
                patientPrivateKey: process.env.PATIENT_PRIVATE_KEY
            });
            txHash = result.txHash;
        }
        catch (blockchainError) {
            console.warn('⚠️ Blockchain consent revoke failed, proceeding with off-chain only:', blockchainError.message);
            if (process.env.NODE_ENV !== 'development') {
                throw blockchainError;
            }
        }
        await EHRConsent_1.EHRConsent.updateOne({ consentId }, {
            $set: {
                isActive: false,
                revokedAt: new Date().toISOString(),
                revokeTxHash: txHash
            }
        });
        console.log(`✅ Consent revoked: ${consentId}`);
        return res.json({
            success: true,
            message: 'Consent revoked successfully',
            txHash
        });
    }
    catch (error) {
        console.error('❌ Error revoking consent:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to revoke consent',
            error: error.message
        });
    }
});
router.put('/verify/:recordId', authMiddleware, async (req, res) => {
    try {
        const { recordId } = req.params;
        const { verifiedBy } = req.body;
        const updated = await EHRUploadRecord_1.EHRUploadRecord.updateOne({ recordId }, {
            $set: {
                isVerified: true,
                verifiedBy,
                verifiedAt: new Date().toISOString()
            }
        });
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
    }
    catch (error) {
        console.error('❌ Error verifying record:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to verify record',
            error: error.message
        });
    }
});
router.get('/all', authMiddleware, async (req, res) => {
    try {
        const records = await EHRUploadRecord_1.EHRUploadRecord.find({}).sort({ uploadedAt: -1 }).lean();
        return res.json({
            success: true,
            count: records.length,
            data: records.map((r) => {
                const { _id, encryptedFile, encryptionKey, encryptionIv, encryptionTag, ...rest } = r;
                return {
                    id: String(_id),
                    ...rest,
                    fileSizeKB: rest.fileSize ? Math.round(rest.fileSize / 1024) : 0
                };
            })
        });
    }
    catch (error) {
        console.error('❌ Error fetching all records:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch records',
            error: error.message
        });
    }
});
exports.default = router;
//# sourceMappingURL=ehr.js.map