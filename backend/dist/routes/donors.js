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
const constants_1 = require("../config/constants");
const notificationService_1 = require("../services/notificationService");
const DonorPledge_1 = require("../models/DonorPledge");
const email_1 = require("../services/email");
const websocket_1 = require("../services/websocket");
const router = express_1.default.Router();
const authMiddleware = process.env.NODE_ENV === 'development' ? devAuth_1.devAuthBypass : auth_1.authenticate;
const looksLikeEmail = (value) => {
    if (typeof value !== 'string')
        return false;
    const trimmed = value.trim();
    return trimmed.length > 3 && trimmed.includes('@') && !trimmed.includes(' ');
};
const getAdminNotificationEmail = () => {
    const explicit = process.env.ADMIN_NOTIFICATION_EMAIL;
    if (looksLikeEmail(explicit))
        return explicit;
    const fallback = process.env.SMTP_USER;
    if (looksLikeEmail(fallback))
        return fallback;
    return null;
};
const bloodTypeToString = (bloodType) => {
    const bloodTypeNum = typeof bloodType === 'number' ? bloodType : Number(bloodType);
    const mapping = {
        [constants_1.BloodType.A_POSITIVE]: 'A+',
        [constants_1.BloodType.A_NEGATIVE]: 'A-',
        [constants_1.BloodType.B_POSITIVE]: 'B+',
        [constants_1.BloodType.B_NEGATIVE]: 'B-',
        [constants_1.BloodType.AB_POSITIVE]: 'AB+',
        [constants_1.BloodType.AB_NEGATIVE]: 'AB-',
        [constants_1.BloodType.O_POSITIVE]: 'O+',
        [constants_1.BloodType.O_NEGATIVE]: 'O-'
    };
    return mapping[bloodTypeNum] || String(bloodType);
};
const organTypeToString = (organType) => {
    const organNum = typeof organType === 'number' ? organType : Number(organType);
    const mapping = {
        [constants_1.OrganType.HEART]: 'Heart',
        [constants_1.OrganType.LIVER]: 'Liver',
        [constants_1.OrganType.KIDNEY]: 'Kidney',
        [constants_1.OrganType.LUNGS]: 'Lungs',
        [constants_1.OrganType.PANCREAS]: 'Pancreas'
    };
    return mapping[organNum] || String(organType);
};
const storage = multer_1.default.memoryStorage();
const upload = (0, multer_1.default)({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        }
        else {
            cb(new Error('Invalid file type. Only PDF, JPEG, and PNG are allowed.'));
        }
    }
});
router.post('/pledge', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        const { fullName, age, bloodType, organsToDonate, medicalHistory, emergencyContact, donorAddress, txHash: clientTxHashRaw, gasUsed: clientGasUsedRaw } = req.body;
        console.log('📥 Received pledge request:', { fullName, age, bloodType, organsToDonate, donorAddress });
        if (!fullName || !age || !bloodType || !organsToDonate || !donorAddress) {
            console.log('❌ Missing fields:', { fullName, age, bloodType, organsToDonate, donorAddress });
            return res.status(400).json({
                success: false,
                message: 'Missing required fields',
                received: { fullName, age, bloodType, organsToDonate, donorAddress }
            });
        }
        if (parseInt(age) < 18) {
            return res.status(400).json({
                success: false,
                message: 'Donor must be at least 18 years old'
            });
        }
        let organArray = [];
        if (organsToDonate) {
            if (Array.isArray(organsToDonate)) {
                organArray = organsToDonate;
            }
            else if (typeof organsToDonate === 'string') {
                organArray = [organsToDonate];
            }
        }
        if (organArray.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'At least one organ must be selected'
            });
        }
        let medicalHistoryHash = null;
        let encryptedMedicalHistory = null;
        if (req.file) {
            const algorithm = 'aes-256-gcm';
            const key = crypto_1.default.randomBytes(32);
            const iv = crypto_1.default.randomBytes(16);
            const cipher = crypto_1.default.createCipheriv(algorithm, key, iv);
            encryptedMedicalHistory = Buffer.concat([
                cipher.update(req.file.buffer),
                cipher.final()
            ]);
            medicalHistoryHash = crypto_1.default
                .createHash('sha256')
                .update(encryptedMedicalHistory)
                .digest('hex');
        }
        let emergencyContactObj = emergencyContact;
        if (typeof emergencyContact === 'string') {
            try {
                emergencyContactObj = JSON.parse(emergencyContact);
            }
            catch (e) {
                emergencyContactObj = null;
            }
        }
        const clientTxHash = typeof clientTxHashRaw === 'string' ? clientTxHashRaw.trim() : '';
        const clientGasUsed = typeof clientGasUsedRaw === 'string' ? clientGasUsedRaw.trim() : '';
        const looksLikeTxHash = (value) => /^0x[a-fA-F0-9]{64}$/.test(value);
        let txHash = looksLikeTxHash(clientTxHash) ? clientTxHash : undefined;
        let gasUsed = clientGasUsed || '0';
        if (txHash) {
            console.log('✅ Using client-provided MetaMask transaction hash for donor pledge');
            console.log(`   TX Hash: ${txHash}`);
            if (gasUsed && gasUsed !== '0')
                console.log(`   Gas Used: ${gasUsed}`);
        }
        else {
            try {
                console.log('🔗 Attempting blockchain transaction...');
                const organTypeMap = {
                    'HEART': 0, 'LIVER': 1, 'KIDNEY': 2, 'LUNGS': 3, 'LUNG': 3, 'PANCREAS': 4
                };
                const organEnums = organArray.map(organ => organTypeMap[organ] ?? 0);
                const medicalHistoryHashForChain = crypto_1.default
                    .createHash('sha256')
                    .update(medicalHistory || 'No significant medical history')
                    .digest('hex');
                const blockchainResult = await blockchain_1.BlockchainService.registerDonorOnChain({
                    name: fullName,
                    age: parseInt(age),
                    bloodType: bloodType,
                    organs: organEnums,
                    medicalHistoryHash: medicalHistoryHashForChain
                });
                txHash = blockchainResult.txHash;
                gasUsed = blockchainResult.gasUsed;
                console.log(`✅ Blockchain transaction successful!`);
                console.log(`   TX Hash: ${txHash}`);
                console.log(`   Gas Used: ${gasUsed}`);
            }
            catch (blockchainError) {
                console.error('❌ Blockchain transaction failed:', blockchainError.message);
                return res.status(500).json({
                    success: false,
                    error: 'Blockchain transaction failed. Please ensure Ganache is running and contracts are deployed.',
                    details: blockchainError.message
                });
            }
        }
        const bloodTypeMap = {
            'A_POS': constants_1.BloodType.A_POSITIVE,
            'A+': constants_1.BloodType.A_POSITIVE,
            'A_NEG': constants_1.BloodType.A_NEGATIVE,
            'A-': constants_1.BloodType.A_NEGATIVE,
            'B_POS': constants_1.BloodType.B_POSITIVE,
            'B+': constants_1.BloodType.B_POSITIVE,
            'B_NEG': constants_1.BloodType.B_NEGATIVE,
            'B-': constants_1.BloodType.B_NEGATIVE,
            'AB_POS': constants_1.BloodType.AB_POSITIVE,
            'AB+': constants_1.BloodType.AB_POSITIVE,
            'AB_NEG': constants_1.BloodType.AB_NEGATIVE,
            'AB-': constants_1.BloodType.AB_NEGATIVE,
            'O_POS': constants_1.BloodType.O_POSITIVE,
            'O+': constants_1.BloodType.O_POSITIVE,
            'O_NEG': constants_1.BloodType.O_NEGATIVE,
            'O-': constants_1.BloodType.O_NEGATIVE
        };
        const organTypeMap = {
            'HEART': constants_1.OrganType.HEART,
            'LIVER': constants_1.OrganType.LIVER,
            'KIDNEY': constants_1.OrganType.KIDNEY,
            'LUNG': constants_1.OrganType.LUNGS,
            'LUNGS': constants_1.OrganType.LUNGS,
            'PANCREAS': constants_1.OrganType.PANCREAS,
            'CORNEA': constants_1.OrganType.KIDNEY,
            'INTESTINE': constants_1.OrganType.LIVER,
            'TISSUE': constants_1.OrganType.KIDNEY,
            'BONE_MARROW': constants_1.OrganType.KIDNEY
        };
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
        const registeredBy = req.user?.walletAddress || donorAddress.toLowerCase();
        const relation = (req.body.relation || 'self');
        console.log(`📝 Creating new pledge: registeredBy=${registeredBy}, relation=${relation}, donorAddress=${donorAddress}`);
        const donorPledge = new DonorPledge_1.DonorPledge({
            donorAddress: donorAddress.toLowerCase(),
            registeredBy: registeredBy.toLowerCase(),
            relation: relation,
            name: fullName,
            age: parseInt(age),
            bloodType: bloodTypeEnum,
            organs: organEnums,
            medicalHistoryHash: medicalHistoryHash || crypto_1.default.createHash('sha256').update(medicalHistory || '').digest('hex'),
            contactInfo: emergencyContactObj?.email || `${donorAddress}@temp.com`,
            emergencyContact: emergencyContactObj,
            consentDocument: req.file ? `consent_${Date.now()}.pdf` : undefined,
            status: constants_1.DonorStatus.PENDING,
            blockchainTxHash: txHash
        });
        await donorPledge.save();
        console.log(`✅ New donor pledge created in MongoDB: ${donorPledge._id} for ${donorAddress}`);
        console.log(`✅ Status: ${donorPledge.status} (should be: ${constants_1.DonorStatus.PENDING})`);
        console.log(`[DB SAVE] Donor saved: { _id: ${donorPledge._id}, patientAddress: '${donorAddress}', status: '${donorPledge.status}' }`);
        try {
            websocket_1.websocketService.notifyNewDonorPledge({
                _id: donorPledge._id,
                patientAddress: donorPledge.donorAddress,
                name: donorPledge.name,
                bloodType: bloodTypeToString(donorPledge.bloodType),
                organs: donorPledge.organs.map(organ => organTypeToString(organ)),
                status: donorPledge.status,
                createdAt: donorPledge.createdAt
            });
            console.log(`📡 io.emit('admin:new-pledge', { _id: ${donorPledge._id}, patientAddress: '${donorAddress}' })`);
        }
        catch (wsError) {
            console.error('⚠️ Failed to emit WebSocket event:', wsError);
        }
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
                await email_1.emailService.sendCustomEmail(adminEmail, subject, html);
            }
        }
        catch (emailError) {
            console.warn('⚠️ Failed to send admin pledge email:', emailError);
        }
        try {
            const recipientEmail = emergencyContactObj?.email || donorPledge.contactInfo;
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
                await email_1.emailService.sendCustomEmail(recipientEmail, subject, html);
            }
        }
        catch (emailError) {
            console.warn('⚠️ Failed to send pledge confirmation email:', emailError);
        }
        try {
            await notificationService_1.NotificationService.notifyDonorPledge({
                recipientAddress: donorAddress,
                pledgeId: String(donorPledge._id),
                status: 'CREATED'
            });
        }
        catch (notifError) {
            console.error('⚠️ Failed to create notification:', notifError);
        }
        return res.status(201).json({
            success: true,
            message: 'Donor pledge submitted successfully and saved to database',
            data: {
                pledgeId: String(donorPledge._id),
                donorAddress: donorPledge.donorAddress,
                name: donorPledge.name,
                bloodType: bloodTypeToString(donorPledge.bloodType),
                organs: donorPledge.organs.map(organ => organTypeToString(organ)),
                txHash: donorPledge.blockchainTxHash,
                status: donorPledge.status,
                createdAt: donorPledge.createdAt
            }
        });
    }
    catch (error) {
        console.error('❌ Error creating donor pledge:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to create donor pledge',
            error: error.message
        });
    }
});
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
        const pledges = await DonorPledge_1.DonorPledge.find({
            donorAddress: walletAddress.toLowerCase()
        }).sort({ createdAt: -1 });
        console.log(`📊 Query result: Found ${pledges.length} pledge(s)`);
        if (pledges.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'No pledges found for this wallet address',
                data: []
            });
        }
        const pledgesData = pledges.map(pledge => {
            console.log(`📋 Processing pledge:`, {
                _id: pledge._id,
                name: pledge.name,
                status: pledge.status,
                bloodType: pledge.bloodType,
                organs: pledge.organs
            });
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
                rejectionReason: pledge.verificationNotes,
                isActive: pledge.status === constants_1.DonorStatus.VERIFIED || pledge.status === constants_1.DonorStatus.ACTIVE
            };
        });
        console.log(`📤 Sending ${pledgesData.length} pledge(s)`);
        return res.json({
            success: true,
            data: pledgesData
        });
    }
    catch (error) {
        console.error('❌ Error fetching pledges:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch pledges',
            error: error.message
        });
    }
});
router.put('/revoke/:pledgeId', authMiddleware, async (req, res) => {
    try {
        const { pledgeId } = req.params;
        const { donorAddress } = req.body;
        console.log(`🔍 Revoking pledge ${pledgeId} for donor ${donorAddress}`);
        const pledge = await DonorPledge_1.DonorPledge.findOne({
            _id: pledgeId,
            donorAddress: donorAddress.toLowerCase()
        });
        if (!pledge) {
            return res.status(404).json({
                success: false,
                message: 'Pledge not found or unauthorized'
            });
        }
        if (pledge.status === constants_1.DonorStatus.REVOKED) {
            return res.status(400).json({
                success: false,
                message: 'Pledge is already revoked'
            });
        }
        const txHash = '0x' + crypto_1.default.randomBytes(32).toString('hex');
        console.log(`⚠️ Blockchain revocation not implemented yet, using temporary hash: ${txHash}`);
        pledge.status = constants_1.DonorStatus.REVOKED;
        pledge.blockchainTxHash = txHash;
        await pledge.save();
        console.log(`✅ Donor pledge revoked: ${pledgeId}`);
        return res.json({
            success: true,
            message: 'Pledge revoked successfully',
            data: {
                txHash,
                status: constants_1.DonorStatus.REVOKED
            }
        });
    }
    catch (error) {
        console.error('❌ Error revoking pledge:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to revoke pledge',
            error: error.message
        });
    }
});
router.get('/all', authMiddleware, async (req, res) => {
    try {
        const { status } = req.query;
        console.log(`🔍 Admin fetching all donors with status filter:`, status || 'all');
        const filter = {};
        if (status) {
            filter.status = status;
        }
        console.log(`📊 MongoDB query filter:`, filter);
        const pledges = await DonorPledge_1.DonorPledge.find(filter).sort({ createdAt: -1 });
        console.log(`✅ Found ${pledges.length} donor pledges`);
        res.json({
            success: true,
            count: pledges.length,
            data: pledges.map(pledge => ({
                pledgeId: pledge._id,
                donorId: pledge._id,
                donorAddress: pledge.donorAddress,
                name: pledge.name,
                age: pledge.age,
                bloodType: bloodTypeToString(pledge.bloodType),
                organs: pledge.organs.map(organ => organTypeToString(organ)),
                status: pledge.status,
                txHash: pledge.blockchainTxHash,
                createdAt: pledge.createdAt,
                verifiedAt: pledge.verifiedAt,
                verifiedBy: pledge.verifiedBy
            }))
        });
    }
    catch (error) {
        console.error('❌ Error fetching donors:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch donors',
            error: error.message
        });
    }
});
router.put('/verify/:pledgeId', authMiddleware, async (req, res) => {
    try {
        const { pledgeId } = req.params;
        const { adminAddress, approved, remarks } = req.body;
        console.log(`🔍 ${approved ? 'Verifying' : 'Rejecting'} pledge ${pledgeId} by admin ${adminAddress}`);
        const pledge = await DonorPledge_1.DonorPledge.findById(pledgeId);
        if (!pledge) {
            return res.status(404).json({
                success: false,
                message: 'Pledge not found'
            });
        }
        const txHash = '0x' + crypto_1.default.randomBytes(32).toString('hex');
        pledge.status = approved ? constants_1.DonorStatus.VERIFIED : constants_1.DonorStatus.REVOKED;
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
    }
    catch (error) {
        console.error('❌ Error verifying pledge:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to verify pledge',
            error: error.message
        });
    }
});
exports.default = router;
//# sourceMappingURL=donors.js.map