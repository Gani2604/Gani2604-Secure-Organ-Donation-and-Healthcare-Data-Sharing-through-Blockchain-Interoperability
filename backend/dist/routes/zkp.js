"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const zkpService_1 = require("../services/zkpService");
const logger_1 = require("../utils/logger");
const ZKProof_1 = require("../models/ZKProof");
const router = express_1.default.Router();
router.post('/generate-eligibility-proof', async (req, res) => {
    try {
        const { age, bloodType, weight, height, medicalConditions, organType, requiredBloodType } = req.body;
        if (!age || !bloodType || !weight || !height || !organType || !requiredBloodType) {
            res.status(400).json({
                error: 'Missing required fields',
                required: ['age', 'bloodType', 'weight', 'height', 'organType', 'requiredBloodType']
            });
            return;
        }
        if (age < 0 || age > 120) {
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
        if (weight < 20 || weight > 200) {
            res.status(400).json({ error: 'Weight must be between 20 and 200 kg' });
            return;
        }
        if (height < 100 || height > 250) {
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
            age,
            bloodType,
            weight,
            height,
            medicalConditions: medicalConditions || [],
            organType,
            requiredBloodType
        });
        logger_1.logger.info(`✅ ZK proof generated - Eligible: ${result.eligible}`);
        try {
            const patientAddress = req.headers['x-patient-address'];
            if (patientAddress) {
                const zkProof = await ZKProof_1.ZKProof.create({
                    patientAddress: patientAddress.toLowerCase(),
                    proofType: 'ORGAN_ELIGIBILITY',
                    proofData: {
                        proof: result.proof,
                        publicSignals: result.publicInputs,
                    },
                    verified: false,
                    metadata: {
                        circuitId: 'organ-eligibility',
                        proofSystem: 'groth16'
                    },
                    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
                });
                logger_1.logger.info(`💾 ZK proof saved to database with ID: ${zkProof._id}`);
            }
        }
        catch (dbError) {
            logger_1.logger.warn('⚠️ Failed to save proof to database:', dbError);
        }
        res.json({
            success: true,
            ...result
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
router.post('/verify-eligibility-proof', async (req, res) => {
    try {
        const { proof, publicInputs } = req.body;
        if (!proof || !publicInputs) {
            res.status(400).json({
                error: 'Missing proof or publicInputs'
            });
            return;
        }
        logger_1.logger.info('🔍 Verifying ZK proof...');
        const isValid = await zkpService_1.ZKPService.verifyEligibilityProof(proof, publicInputs);
        logger_1.logger.info(`✅ ZK proof verification result: ${isValid}`);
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