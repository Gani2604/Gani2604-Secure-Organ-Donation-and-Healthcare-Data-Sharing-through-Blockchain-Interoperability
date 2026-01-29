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
const ehrRecords = [];
const consentRecords = [];
let recordIdCounter = 1;
let consentIdCounter = 1;
router.post('/upload', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        const { patientAddress, recordType, description, doctorAddress, hospitalName, dateOfRecord } = req.body;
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
        const { txHash } = await blockchain_1.BlockchainService.anchorEHRHashOnChain({
            patientAddress,
            dataHash: fileHash,
            recordType: recordType,
            uploaderPrivateKey: process.env.PATIENT_PRIVATE_KEY
        });
        const recordId = `EHR-${Date.now()}-${recordIdCounter}`;
        const record = {
            id: recordIdCounter++,
            recordId,
            patientAddress: patientAddress.toLowerCase(),
            doctorAddress: doctorAddress.toLowerCase(),
            recordType,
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
router.get('/records/:patientAddress', authMiddleware, async (req, res) => {
    try {
        const { patientAddress } = req.params;
        const records = ehrRecords.filter(r => r.patientAddress.toLowerCase() === patientAddress?.toLowerCase());
        return res.json({
            success: true,
            count: records.length,
            data: records.map(({ encryptedFile, encryptionKey, encryptionIv, encryptionTag, ...rest }) => ({
                ...rest,
                canDecrypt: true
            }))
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
        const record = ehrRecords.find(r => r.recordId === recordId);
        if (!record) {
            return res.status(404).json({
                success: false,
                message: 'Record not found'
            });
        }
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
            return res.send(decryptedFile);
        }
        else {
            const { encryptedFile, encryptionKey, encryptionIv, encryptionTag, ...rest } = record;
            return res.json({
                success: true,
                data: rest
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
        const consentId = `CONSENT-${Date.now()}-${consentIdCounter}`;
        const { txHash } = await blockchain_1.BlockchainService.grantEHRConsentOnChain({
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
        websocket_1.websocketService.notifyConsentGranted(granteeAddress.toLowerCase(), patientAddress.toLowerCase(), 'Patient');
        try {
            const doctor = await User_1.User.findOne({
                walletAddress: granteeAddress.toLowerCase()
            });
            if (doctor && doctor.email) {
                await email_1.emailService.sendConsentGrantedEmail(doctor.email, doctor.name || 'Doctor', 'Patient');
                logger_1.logger.info(`Consent granted email sent to doctor ${doctor.email}`);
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
        const consents = consentRecords.filter(c => c.patientAddress.toLowerCase() === patientAddress?.toLowerCase() &&
            c.isActive);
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
        const consentIndex = consentRecords.findIndex(c => c.consentId === consentId &&
            c.patientAddress.toLowerCase() === patientAddress.toLowerCase());
        if (consentIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Consent not found or unauthorized'
            });
        }
        const { txHash } = await blockchain_1.BlockchainService.revokeEHRConsentOnChain({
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
        return res.json({
            success: true,
            count: ehrRecords.length,
            data: ehrRecords.map(({ encryptedFile, encryptionKey, encryptionIv, encryptionTag, ...rest }) => ({
                ...rest,
                fileSizeKB: rest.fileSize ? Math.round(rest.fileSize / 1024) : 0
            }))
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