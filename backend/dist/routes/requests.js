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
const router = express_1.default.Router();
const authMiddleware = process.env.NODE_ENV === 'development' ? devAuth_1.devAuthBypass : auth_1.authenticate;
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
const organRequests = [];
let requestIdCounter = 1;
router.post('/create', authMiddleware, upload.single('doctorReport'), async (req, res) => {
    try {
        const { organType, urgency, bloodType, medicalCondition, hospitalName, patientAddress } = req.body;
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
        let txHash = '0x' + crypto_1.default.randomBytes(32).toString('hex');
        let gasUsed = '0';
        const requestId = `REQ-${Date.now()}-${requestIdCounter}`;
        try {
            console.log('🔗 Attempting blockchain transaction for organ request...');
            const organTypeMap = {
                'HEART': 0, 'LIVER': 1, 'KIDNEY': 2, 'LUNGS': 3, 'LUNG': 3, 'PANCREAS': 4
            };
            const bloodTypeMap = {
                'A_POS': 0, 'A_NEG': 1, 'B_POS': 2, 'B_NEG': 3,
                'O_POS': 4, 'O_NEG': 5, 'AB_POS': 6, 'AB_NEG': 7
            };
            const organEnum = organTypeMap[organType] ?? 0;
            const bloodEnum = bloodTypeMap[bloodType] ?? 4;
            const urgencyEnum = parseInt(urgency);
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
        const request = {
            id: requestIdCounter++,
            requestId,
            patientAddress: patientAddress.toLowerCase(),
            organType,
            urgency: parseInt(urgency),
            bloodType,
            medicalCondition: encryptedCondition.toString('base64'),
            hospitalName,
            reportHash,
            encryptedReport: encryptedReport?.toString('base64'),
            status: 'pending',
            txHash,
            gasUsed,
            matchedDonorId: null,
            matchCompatibilityScore: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        organRequests.push(request);
        console.log(`✅ Organ request created: ${requestId} for ${patientAddress}`);
        return res.status(201).json({
            success: true,
            message: 'Organ request created successfully',
            data: {
                requestId: request.requestId,
                txHash: request.txHash,
                gasUsed: request.gasUsed,
                status: request.status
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
        const requests = organRequests.filter(r => r.patientAddress.toLowerCase() === patientAddress?.toLowerCase());
        return res.json({
            success: true,
            count: requests.length,
            data: requests.map(({ medicalCondition, encryptedReport, ...rest }) => ({
                ...rest,
                medicalNotes: 'Encrypted - View in secure dashboard'
            }))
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
        const requestIndex = organRequests.findIndex(r => r.requestId === requestId &&
            r.patientAddress.toLowerCase() === patientAddress.toLowerCase());
        if (requestIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Request not found or unauthorized'
            });
        }
        if (organRequests[requestIndex].status === 'cancelled') {
            return res.status(400).json({
                success: false,
                message: 'Request is already cancelled'
            });
        }
        if (['completed', 'approved'].includes(organRequests[requestIndex].status)) {
            return res.status(400).json({
                success: false,
                message: 'Cannot cancel a completed or approved request'
            });
        }
        organRequests[requestIndex].status = 'cancelled';
        organRequests[requestIndex].cancelledAt = new Date().toISOString();
        organRequests[requestIndex].updatedAt = new Date().toISOString();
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
        let filteredRequests = organRequests;
        if (status) {
            filteredRequests = filteredRequests.filter(r => r.status === status);
        }
        if (organType) {
            filteredRequests = filteredRequests.filter(r => r.organType === organType);
        }
        return res.json({
            success: true,
            count: filteredRequests.length,
            data: filteredRequests.map(({ encryptedCondition, encryptedReport, ...rest }) => rest)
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