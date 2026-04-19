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
const OrganRequest_1 = require("../models/OrganRequest");
const User_1 = require("../models/User");
const email_1 = require("../services/email");
const websocket_1 = require("../services/websocket");
const router = express_1.default.Router();
const authMiddleware = process.env.NODE_ENV === 'development' ? devAuth_1.devAuthBypass : auth_1.authenticate;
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
    return mapping[bloodTypeNum] || 'Unknown';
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
    return mapping[organNum] || 'Unknown';
};
const urgencyToString = (urgency) => {
    const urgencyNum = typeof urgency === 'number' ? urgency : Number(urgency);
    const mapping = {
        0: 'Low',
        1: 'Medium',
        2: 'High',
        3: 'Critical',
        4: 'Emergency'
    };
    return mapping[urgencyNum] || 'Unknown';
};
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
const storage = multer_1.default.memoryStorage();
const upload = (0, multer_1.default)({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['application/pdf'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        }
        else {
            cb(new Error('Invalid file type. Only PDF is allowed.'));
        }
    }
});
router.post('/create', authMiddleware, upload.single('doctorReport'), async (req, res) => {
    try {
        const { organType, urgency, bloodType, medicalCondition, hospitalName, patientAddress, txHash: clientTxHashRaw, gasUsed: clientGasUsedRaw } = req.body;
        if (!organType || !urgency || !bloodType || !medicalCondition || !hospitalName || !patientAddress) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields'
            });
        }
        const algorithm = 'aes-256-gcm';
        const key = crypto_1.default.randomBytes(32);
        const iv = crypto_1.default.randomBytes(16);
        const cipher = crypto_1.default.createCipheriv(algorithm, key, iv);
        const encryptedCondition = Buffer.concat([
            cipher.update(medicalCondition, 'utf8'),
            cipher.final()
        ]);
        let reportHash = null;
        let encryptedReport = null;
        if (req.file) {
            const reportCipher = crypto_1.default.createCipheriv(algorithm, key, crypto_1.default.randomBytes(16));
            encryptedReport = Buffer.concat([
                reportCipher.update(req.file.buffer),
                reportCipher.final()
            ]);
            reportHash = crypto_1.default
                .createHash('sha256')
                .update(encryptedReport)
                .digest('hex');
        }
        const clientTxHash = typeof clientTxHashRaw === 'string' ? clientTxHashRaw.trim() : '';
        const clientGasUsed = typeof clientGasUsedRaw === 'string' ? clientGasUsedRaw.trim() : '';
        let txHash = clientTxHash && clientTxHash.startsWith('0x')
            ? clientTxHash
            : ('0x' + crypto_1.default.randomBytes(32).toString('hex'));
        let gasUsed = clientGasUsed || '0';
        const urgencyParsed = parseInt(urgency, 10);
        if (!Number.isFinite(urgencyParsed)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid urgency level. Must be a number between 1 and 5'
            });
        }
        const urgencyEnumRaw = urgencyParsed - 1;
        if (urgencyEnumRaw < 0 || urgencyEnumRaw > 4) {
            return res.status(400).json({
                success: false,
                message: 'Invalid urgency level. Must be between 1 and 5'
            });
        }
        const urgencyEnum = urgencyEnumRaw >= constants_1.UrgencyLevel.CRITICAL
            ? constants_1.UrgencyLevel.CRITICAL
            : urgencyEnumRaw;
        if (clientTxHash) {
            console.log('✅ Using client-provided MetaMask transaction hash for organ request');
            console.log(`   TX Hash: ${txHash}`);
            if (gasUsed && gasUsed !== '0')
                console.log(`   Gas Used: ${gasUsed}`);
        }
        else {
            try {
                console.log('🔗 Attempting blockchain transaction for organ request...');
                const organTypeMap = {
                    'HEART': 0, 'LIVER': 1, 'KIDNEY': 2, 'LUNGS': 3, 'LUNG': 3, 'PANCREAS': 4,
                    'CORNEA': 2, 'INTESTINE': 1, 'TISSUE': 2, 'BONE_MARROW': 2
                };
                const bloodTypeMap = {
                    'A_POS': 0, 'A_NEG': 1, 'B_POS': 2, 'B_NEG': 3,
                    'O_POS': 4, 'O_NEG': 5, 'AB_POS': 6, 'AB_NEG': 7
                };
                const organEnum = organTypeMap[organType] ?? 0;
                const bloodEnum = bloodTypeMap[bloodType] ?? 4;
                const blockchainResult = await blockchain_1.BlockchainService.createOrganRequestOnChain({
                    organType: organEnum,
                    urgency: urgencyEnum,
                    bloodType: bloodEnum,
                    medicalNotes: medicalCondition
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
        const bloodTypeStringMap = {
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
        const organTypeStringMap = {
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
        const patientName = req.body.patientName || undefined;
        const patientAge = req.body.age ? parseInt(req.body.age) : undefined;
        const contactPhone = req.body.contactPhone || undefined;
        const organRequest = new OrganRequest_1.OrganRequest({
            patientAddress: patientAddress.toLowerCase(),
            patientName,
            age: patientAge,
            contactPhone,
            organType: organTypeEnum,
            urgency: urgencyEnum,
            bloodType: bloodTypeEnum,
            medicalReport: encryptedCondition.toString('base64'),
            medicalReportHash: reportHash || crypto_1.default.createHash('sha256').update(medicalCondition).digest('hex'),
            hospitalId: hospitalName,
            doctorNotes: medicalCondition,
            status: constants_1.RequestStatus.PENDING,
            priority: 0,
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
        try {
            websocket_1.websocketService.notifyNewOrganRequest({
                _id: organRequest._id,
                patientAddress: organRequest.patientAddress,
                organType: constants_1.OrganType[organRequest.organType],
                urgency: organRequest.urgency,
                bloodType: constants_1.BloodType[organRequest.bloodType],
                status: organRequest.status,
                priority: organRequest.priority,
                createdAt: organRequest.createdAt
            });
            console.log(`📡 io.emit('admin:new-request', { _id: ${organRequest._id}, patientAddress: '${patientAddress}' })`);
        }
        catch (wsError) {
            console.error('⚠️ Failed to emit WebSocket event:', wsError);
        }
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
                await email_1.emailService.sendCustomEmail(adminEmail, subject, html);
            }
        }
        catch (emailError) {
            console.warn('⚠️ Failed to send admin organ-request email:', emailError);
        }
        try {
            const patientUser = await User_1.User.findOne({ walletAddress: organRequest.patientAddress }).select('email name').lean();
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
                await email_1.emailService.sendCustomEmail(patientEmail, subject, html);
            }
        }
        catch (emailError) {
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
    }
    catch (error) {
        console.error('❌ Error creating organ request:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to create organ request',
            error: error.message
        });
    }
});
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
        const queryFilter = {
            $or: [
                { patientAddress: normalizedAddress },
                { patient: normalizedAddress },
                { walletAddress: normalizedAddress }
            ]
        };
        console.log(`📊 MongoDB query filter:`, JSON.stringify(queryFilter, null, 2));
        const requests = await OrganRequest_1.OrganRequest.find(queryFilter).sort({ createdAt: -1 });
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
        return res.json({
            success: true,
            count: requests.length,
            data: requests.map(request => {
                let patientAddr = 'unknown';
                if (typeof request.patientAddress === 'string') {
                    patientAddr = request.patientAddress;
                }
                else if (request.patientAddress && typeof request.patientAddress === 'object') {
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
                    urgencyLevel: request.urgency,
                    bloodType: bloodTypeToString(request.bloodType),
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
    }
    catch (error) {
        console.error('❌ Error fetching requests:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch requests',
            error: error.message
        });
    }
});
router.put('/cancel/:requestId', authMiddleware, async (req, res) => {
    try {
        const { requestId } = req.params;
        const { patientAddress } = req.body;
        console.log(`🔍 Cancelling request ${requestId} for patient ${patientAddress}`);
        const request = await OrganRequest_1.OrganRequest.findOne({
            _id: requestId,
            patientAddress: patientAddress.toLowerCase()
        });
        if (!request) {
            return res.status(404).json({
                success: false,
                message: 'Request not found or unauthorized'
            });
        }
        if (request.status === constants_1.RequestStatus.CANCELLED) {
            return res.status(400).json({
                success: false,
                message: 'Request is already cancelled'
            });
        }
        if ([constants_1.RequestStatus.COMPLETED].includes(request.status)) {
            return res.status(400).json({
                success: false,
                message: 'Cannot cancel a completed request'
            });
        }
        request.status = constants_1.RequestStatus.CANCELLED;
        await request.save();
        console.log(`✅ Organ request cancelled: ${requestId}`);
        return res.json({
            success: true,
            message: 'Request cancelled successfully',
            data: {
                status: 'cancelled'
            }
        });
    }
    catch (error) {
        console.error('❌ Error cancelling request:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to cancel request',
            error: error.message
        });
    }
});
router.get('/all', authMiddleware, async (req, res) => {
    try {
        const { status, organType } = req.query;
        console.log(`🔍 Admin fetching all organ requests with filters:`, { status, organType });
        const filter = {};
        if (status) {
            filter.status = status;
        }
        if (organType) {
            filter.organType = parseInt(organType);
        }
        console.log(`📊 MongoDB query filter:`, filter);
        const requests = await OrganRequest_1.OrganRequest.find(filter).sort({ priority: -1, createdAt: -1 });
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
    }
    catch (error) {
        console.error('❌ Error fetching all requests:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch requests',
            error: error.message
        });
    }
});
exports.default = router;
//# sourceMappingURL=requests.js.map