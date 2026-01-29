"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const express_validator_1 = require("express-validator");
const UserProfile_1 = require("../models/UserProfile");
const logger_1 = require("../utils/logger");
const router = express_1.default.Router();
const validate = (validations) => {
    return async (req, res, next) => {
        for (const validation of validations) {
            const result = await validation.run(req);
            if (!result.isEmpty()) {
                res.status(400).json({
                    success: false,
                    message: 'Validation error',
                    errors: result.array()
                });
                return;
            }
        }
        next();
    };
};
router.get('/:walletAddress', async (req, res) => {
    try {
        console.log(`⚠️ DEV MODE: Bypassing authentication for /${req.params.walletAddress}`);
        const { walletAddress } = req.params;
        if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid wallet address format'
            });
        }
        const profile = await UserProfile_1.UserProfile.findOne({
            walletAddress: walletAddress.toLowerCase()
        });
        if (!profile) {
            return res.json({
                success: true,
                data: {
                    walletAddress: walletAddress.toLowerCase(),
                    bloodType: null,
                    dateOfBirth: null,
                    gender: null,
                    height: null,
                    weight: null,
                    allergies: [],
                    medications: [],
                    medicalConditions: [],
                    emergencyContactName: null,
                    emergencyContactPhone: null,
                    emergencyContactRelation: null,
                    insuranceProvider: null,
                    insuranceId: null,
                    address: {}
                }
            });
        }
        return res.json({
            success: true,
            data: profile
        });
    }
    catch (error) {
        logger_1.logger.error('Profile fetch error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch profile'
        });
    }
});
router.put('/:walletAddress', validate([
    (0, express_validator_1.body)('bloodType')
        .optional()
        .isIn(['A_POS', 'A_NEG', 'B_POS', 'B_NEG', 'AB_POS', 'AB_NEG', 'O_POS', 'O_NEG'])
        .withMessage('Invalid blood type'),
    (0, express_validator_1.body)('dateOfBirth')
        .optional()
        .isISO8601()
        .withMessage('Invalid date format'),
    (0, express_validator_1.body)('gender')
        .optional()
        .isIn(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY'])
        .withMessage('Invalid gender'),
    (0, express_validator_1.body)('height')
        .optional()
        .isFloat({ min: 50, max: 300 })
        .withMessage('Height must be between 50 and 300 cm'),
    (0, express_validator_1.body)('weight')
        .optional()
        .isFloat({ min: 20, max: 500 })
        .withMessage('Weight must be between 20 and 500 kg'),
    (0, express_validator_1.body)('allergies')
        .optional()
        .isArray()
        .withMessage('Allergies must be an array'),
    (0, express_validator_1.body)('medications')
        .optional()
        .isArray()
        .withMessage('Medications must be an array'),
    (0, express_validator_1.body)('medicalConditions')
        .optional()
        .isArray()
        .withMessage('Medical conditions must be an array'),
    (0, express_validator_1.body)('emergencyContactPhone')
        .optional()
        .matches(/^\+?[\d\s\-\(\)]+$/)
        .withMessage('Invalid phone format')
]), async (req, res) => {
    try {
        console.log(`⚠️ DEV MODE: Bypassing authentication for /${req.params.walletAddress}`);
        const { walletAddress } = req.params;
        if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid wallet address format'
            });
        }
        const updateData = {
            walletAddress: walletAddress.toLowerCase(),
            ...req.body
        };
        Object.keys(updateData).forEach(key => {
            if (updateData[key] === undefined) {
                delete updateData[key];
            }
        });
        const profile = await UserProfile_1.UserProfile.findOneAndUpdate({ walletAddress: walletAddress.toLowerCase() }, updateData, {
            new: true,
            upsert: true,
            runValidators: true
        });
        logger_1.logger.info(`✅ Profile updated for ${walletAddress}`);
        return res.json({
            success: true,
            message: 'Profile updated successfully',
            data: profile
        });
    }
    catch (error) {
        logger_1.logger.error('Profile update error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to update profile'
        });
    }
});
router.delete('/:walletAddress', async (req, res) => {
    try {
        console.log(`⚠️ DEV MODE: Bypassing authentication for delete /${req.params.walletAddress}`);
        const { walletAddress } = req.params;
        if (!walletAddress) {
            return res.status(400).json({
                success: false,
                message: 'Wallet address is required'
            });
        }
        const profile = await UserProfile_1.UserProfile.findOneAndDelete({
            walletAddress: walletAddress.toLowerCase()
        });
        if (!profile) {
            return res.status(404).json({
                success: false,
                message: 'Profile not found'
            });
        }
        logger_1.logger.info(`🗑️ Profile deleted for ${walletAddress}`);
        return res.json({
            success: true,
            message: 'Profile deleted successfully'
        });
    }
    catch (error) {
        logger_1.logger.error('Profile delete error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to delete profile'
        });
    }
});
exports.default = router;
//# sourceMappingURL=profile.js.map