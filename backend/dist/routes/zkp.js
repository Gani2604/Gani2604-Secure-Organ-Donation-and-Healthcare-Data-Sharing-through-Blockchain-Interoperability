"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const zkpService_1 = require("../services/zkpService");
const email_1 = require("../services/email");
const User_1 = require("../models/User");
const logger_1 = require("../utils/logger");
const ZKProof_1 = require("../models/ZKProof");
const auth_1 = require("../middleware/auth");
const constants_1 = require("../config/constants");
const router = express_1.default.Router();
const resolveNotificationEmail = (email) => {
    const raw = String(email || '').trim().toLowerCase();
    const devOverride = String(process.env.DEV_NOTIFICATION_EMAIL || '').trim().toLowerCase();
    const looksDeliverable = (addr) => {
        if (!addr)
            return false;
        if (/@dev\.local$/i.test(addr))
            return false;
        if (/@.*\.test$/i.test(addr))
            return false;
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr);
    };
    if (looksDeliverable(raw))
        return raw;
    if (looksDeliverable(devOverride))
        return devOverride;
    return '';
};
router.post('/generate-eligibility-proof', async (req, res) => {
    try {
        const { age, bloodType, weight, height, medicalConditions, organType, requiredBloodType } = req.body;
        const ageNum = Number(age);
        const weightNum = Number(weight);
        const heightNum = Number(height);
        if (!ageNum || !bloodType || !weightNum || !heightNum || !organType || !requiredBloodType) {
            res.status(400).json({
                error: 'Missing required fields',
                required: ['age', 'bloodType', 'weight', 'height', 'organType', 'requiredBloodType']
            });
            return;
        }
        if (Number.isNaN(ageNum) || ageNum < 0 || ageNum > 120) {
            res.status(400).json({ error: 'Invalid age' });
            return;
        }
        const validBloodTypes = ['O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS'];
        if (!validBloodTypes.includes(bloodType)) {
            res.status(400).json({
                error: 'Invalid blood type',
                validTypes: validBloodTypes
            });
            return;
        }
        if (Number.isNaN(weightNum) || weightNum < 20 || weightNum > 200) {
            res.status(400).json({ error: 'Weight must be between 20 and 200 kg' });
            return;
        }
        if (Number.isNaN(heightNum) || heightNum < 100 || heightNum > 250) {
            res.status(400).json({ error: 'Height must be between 100 and 250 cm' });
            return;
        }
        const validOrganTypes = ['HEART', 'LIVER', 'KIDNEY', 'LUNGS', 'LUNG', 'PANCREAS', 'INTESTINE'];
        if (!validOrganTypes.includes(organType.toUpperCase())) {
            res.status(400).json({
                error: 'Invalid organ type',
                validTypes: validOrganTypes
            });
            return;
        }
        logger_1.logger.info(`📝 Generating ZK proof for ${organType} transplant eligibility...`);
        const result = await zkpService_1.ZKPService.generateEligibilityProof({
            age: ageNum,
            bloodType,
            weight: weightNum,
            height: heightNum,
            medicalConditions: medicalConditions || [],
            organType,
            requiredBloodType
        });
        logger_1.logger.info(`✅ ZK proof generated - Eligible: ${result.eligible}`);
        let savedProofId;
        try {
            const patientAddress = req.headers['x-patient-address'] || req.body.patientAddress || req.body.walletAddress;
            let patientEmail = '';
            let patientName = '';
            if (patientAddress) {
                const patient = await User_1.User.findOne({ walletAddress: patientAddress.toLowerCase() });
                if (patient) {
                    patientEmail = patient.email;
                    patientName = patient.name;
                }
                const zkProof = await ZKProof_1.ZKProof.create({
                    patientAddress: patientAddress.toLowerCase(),
                    proofType: constants_1.ZKProofType.ELIGIBILITY,
                    organType: String(organType).toUpperCase(),
                    eligible: Boolean(result.eligible),
                    proofData: {
                        proof: result.proof.proof,
                        publicSignals: result.proof.publicSignals,
                    },
                    verified: false,
                    metadata: {
                        circuitId: 'organ-eligibility',
                        proofSystem: 'groth16'
                    },
                    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
                });
                logger_1.logger.info(`💾 ZK proof saved to database with ID: ${zkProof._id}`);
                savedProofId = String(zkProof._id);
                const notifyEmail = resolveNotificationEmail(patientEmail);
                if (notifyEmail) {
                    await email_1.emailService.sendZKPRequestSubmittedEmail(notifyEmail, patientName || patientAddress, String(organType).toUpperCase());
                }
                else {
                    logger_1.logger.warn(`⚠️ ZKP request email skipped: no deliverable email for ${patientAddress} (set DEV_NOTIFICATION_EMAIL or update user email)`);
                }
            }
            else {
                logger_1.logger.warn('⚠️ ZKP proof saved/email skipped: missing x-patient-address header (or patientAddress in body)');
            }
        }
        catch (dbError) {
            logger_1.logger.warn('⚠️ Failed to save proof to database:', dbError);
        }
        res.json({
            success: true,
            ...result,
            proofId: savedProofId
        });
    }
    catch (error) {
        logger_1.logger.error('❌ Error generating ZK proof:', error);
        res.status(500).json({
            error: 'Failed to generate proof',
            message: error.message
        });
    }
});
router.post('/verify-eligibility-proof', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const { proofId, proof, publicInputs } = req.body;
        if (!proof || !publicInputs) {
            res.status(400).json({
                error: 'Missing proof or publicInputs'
            });
            return;
        }
        logger_1.logger.info('🔍 Verifying ZK proof...');
        const isValid = await zkpService_1.ZKPService.verifyEligibilityProof(proof, publicInputs);
        logger_1.logger.info(`✅ ZK proof verification result: ${isValid}`);
        if (proofId) {
            const existing = await ZKProof_1.ZKProof.findById(proofId);
            if (existing) {
                const signals = Array.isArray(publicInputs)
                    ? publicInputs
                    : (Array.isArray(existing?.proofData?.publicSignals) ? existing.proofData.publicSignals : []);
                const eligibleSignal = String(signals?.[2] ?? '0');
                const eligible = eligibleSignal === '1';
                existing.proofValid = Boolean(isValid);
                existing.eligible = Boolean(isValid) ? eligible : false;
                existing.verified = true;
                existing.verifiedBy = req.user?.walletAddress;
                existing.verifiedAt = new Date();
                await existing.save();
                const patient = await User_1.User.findOne({ walletAddress: existing.patientAddress.toLowerCase() });
                const notifyEmail = resolveNotificationEmail(patient?.email);
                if (notifyEmail) {
                    await email_1.emailService.sendZKPVerificationEmail(notifyEmail, patient?.name || existing.patientAddress, Boolean(isValid), Boolean(isValid) ? eligible : false, existing.organType || 'Unknown');
                }
                else {
                    logger_1.logger.warn(`⚠️ ZKP verification email skipped: no deliverable email for ${existing.patientAddress} (set DEV_NOTIFICATION_EMAIL or update user email)`);
                }
            }
            else {
                logger_1.logger.warn(`⚠️ verify-eligibility-proof: proofId not found: ${proofId}`);
            }
        }
        else {
            logger_1.logger.warn('⚠️ verify-eligibility-proof: missing proofId; skipping DB update and email notification');
        }
        res.json({
            success: true,
            valid: isValid
        });
    }
    catch (error) {
        logger_1.logger.error('❌ Error verifying ZK proof:', error);
        res.status(500).json({
            error: 'Failed to verify proof',
            message: error.message
        });
    }
});
router.get('/my-proofs', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.PATIENT]), async (req, res) => {
    try {
        const walletAddress = String(req.user?.walletAddress || '').toLowerCase();
        if (!walletAddress) {
            res.status(401).json({ success: false, message: 'Wallet address not found' });
            return;
        }
        const proofs = await ZKProof_1.ZKProof
            .find({ patientAddress: walletAddress })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();
        const formatted = (proofs || []).map((p) => ({
            id: String(p._id),
            organType: p.organType || 'UNKNOWN',
            proofType: p.proofType,
            createdAt: p.createdAt,
            expiresAt: p.expiresAt,
            verified: Boolean(p.verifiedBy || p.verifiedAt || p.verified),
            verifiedAt: p.verifiedAt,
            verifiedBy: p.verifiedBy,
            proofValid: typeof p.proofValid === 'boolean' ? p.proofValid : undefined,
            eligible: typeof p.eligible === 'boolean' ? p.eligible : undefined
        }));
        res.json({
            success: true,
            data: {
                proofs: formatted,
                count: formatted.length
            }
        });
    }
    catch (error) {
        logger_1.logger.error('❌ Error fetching patient ZK proofs:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch proofs',
            error: error.message
        });
    }
});
router.post('/check-eligibility', async (req, res) => {
    try {
        const { age, bloodType, weight, height, medicalConditions, organType, requiredBloodType } = req.body;
        if (!age || !bloodType || !weight || !height || !organType || !requiredBloodType) {
            res.status(400).json({
                error: 'Missing required fields'
            });
            return;
        }
        const report = zkpService_1.ZKPService.getEligibilityReport({
            age,
            bloodType,
            weight,
            height,
            medicalConditions: medicalConditions || [],
            organType,
            requiredBloodType
        });
        res.json({
            success: true,
            ...report
        });
    }
    catch (error) {
        logger_1.logger.error('❌ Error checking eligibility:', error);
        res.status(500).json({
            error: 'Failed to check eligibility',
            message: error.message
        });
    }
});
exports.default = router;
//# sourceMappingURL=zkp.js.map