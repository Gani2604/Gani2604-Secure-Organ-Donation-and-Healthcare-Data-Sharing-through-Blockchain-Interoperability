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
const notificationService_1 = require("../services/notificationService");
const router = express_1.default.Router();
const authMiddleware = process.env.NODE_ENV === 'development' ? devAuth_1.devAuthBypass : auth_1.authenticate;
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
const donors = [];
let donorIdCounter = 1;
router.post('/pledge', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        const { fullName, age, bloodType, organsToDonate, medicalHistory, emergencyContact, donorAddress } = req.body;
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
        let txHash;
        let gasUsed = '0';
        try {
            console.log('🔗 Attempting blockchain transaction...');
            const organTypeMap = {
                'HEART': 0, 'LIVER': 1, 'KIDNEY': 2, 'LUNGS': 3, 'LUNG': 3, 'PANCREAS': 4
            };
            const organEnums = organArray.map(organ => organTypeMap[organ] ?? 0);
            const medicalHistoryHash = crypto_1.default
                .createHash('sha256')
                .update(medicalHistory || 'No significant medical history')
                .digest('hex');
            const blockchainResult = await blockchain_1.BlockchainService.registerDonorOnChain({
                name: fullName,
                age: parseInt(age),
                bloodType: bloodType,
                organs: organEnums,
                medicalHistoryHash: medicalHistoryHash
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
        const pledge = {
            id: donorIdCounter++,
            pledgeId: `PLEDGE-${Date.now()}-${donorIdCounter}`,
            fullName,
            age: parseInt(age),
            bloodType,
            organsToDonate: organArray,
            medicalHistory: medicalHistory || 'Not provided',
            emergencyContact: emergencyContactObj,
            donorAddress: donorAddress.toLowerCase(),
            medicalHistoryHash,
            encryptedMedicalHistory: encryptedMedicalHistory?.toString('base64'),
            status: 'pending',
            txHash,
            gasUsed,
            registeredAt: new Date().toISOString(),
            verifiedAt: null,
            verifiedBy: null,
            adminRemarks: null
        };
        donors.push(pledge);
        console.log(`✅ Donor pledge created: ${pledge.pledgeId} for ${donorAddress}`);
        try {
            await notificationService_1.NotificationService.notifyDonorPledge({
                recipientAddress: donorAddress,
                pledgeId: pledge.pledgeId,
                status: 'CREATED'
            });
        }
        catch (notifError) {
            console.error('⚠️ Failed to create notification:', notifError);
        }
        return res.status(201).json({
            success: true,
            message: 'Donor pledge submitted successfully',
            data: {
                pledgeId: pledge.pledgeId,
                txHash: pledge.txHash,
                gasUsed: pledge.gasUsed,
                status: pledge.status,
                donorId: pledge.id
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
        const pledge = donors.find(d => d.donorAddress?.toLowerCase() === walletAddress?.toLowerCase());
        if (!pledge) {
            return res.status(404).json({
                success: false,
                message: 'No pledge found for this wallet address',
                data: null
            });
        }
        const { encryptedMedicalHistory, ...pledgeData } = pledge;
        return res.json({
            success: true,
            data: {
                ...pledgeData,
                donorId: pledge.id,
                isActive: pledge.status === 'verified'
            }
        });
    }
    catch (error) {
        console.error('❌ Error fetching pledge:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch pledge',
            error: error.message
        });
    }
});
router.put('/revoke/:pledgeId', authMiddleware, async (req, res) => {
    try {
        const { pledgeId } = req.params;
        const { donorAddress } = req.body;
        const pledgeIndex = donors.findIndex(d => d.pledgeId === pledgeId &&
            d.donorAddress.toLowerCase() === donorAddress.toLowerCase());
        if (pledgeIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Pledge not found or unauthorized'
            });
        }
        if (donors[pledgeIndex].status === 'revoked') {
            return res.status(400).json({
                success: false,
                message: 'Pledge is already revoked'
            });
        }
        const txHash = '0x' + crypto_1.default.randomBytes(32).toString('hex');
        console.log(`⚠️ Blockchain revocation not implemented yet, using temporary hash: ${txHash}`);
        donors[pledgeIndex].status = 'revoked';
        donors[pledgeIndex].revokedAt = new Date().toISOString();
        donors[pledgeIndex].revokeTxHash = txHash;
        console.log(`✅ Donor pledge revoked: ${pledgeId}`);
        return res.json({
            success: true,
            message: 'Pledge revoked successfully',
            data: {
                txHash,
                status: 'revoked'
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
        let filteredDonors = donors;
        if (status) {
            filteredDonors = donors.filter(d => d.status === status);
        }
        res.json({
            success: true,
            count: filteredDonors.length,
            data: filteredDonors.map(({ encryptedMedicalHistory, ...rest }) => rest)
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
        const pledgeIndex = donors.findIndex(d => d.pledgeId === pledgeId);
        if (pledgeIndex === -1) {
            return res.status(404).json({
                success: false,
                message: 'Pledge not found'
            });
        }
        const txHash = '0x' + crypto_1.default.randomBytes(32).toString('hex');
        donors[pledgeIndex].status = approved ? 'verified' : 'rejected';
        donors[pledgeIndex].verifiedAt = new Date().toISOString();
        donors[pledgeIndex].verifiedBy = adminAddress;
        donors[pledgeIndex].adminRemarks = remarks || null;
        donors[pledgeIndex].verifyTxHash = txHash;
        console.log(`✅ Donor pledge ${approved ? 'verified' : 'rejected'}: ${pledgeId}`);
        return res.json({
            success: true,
            message: `Pledge ${approved ? 'verified' : 'rejected'} successfully`,
            data: {
                txHash,
                status: donors[pledgeIndex].status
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