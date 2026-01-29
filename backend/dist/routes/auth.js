"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const express_validator_1 = require("express-validator");
const auth_1 = require("../middleware/auth");
const security_1 = require("../middleware/security");
const User_1 = require("../models/User");
const constants_1 = require("../config/constants");
const logger_1 = require("../utils/logger");
const router = express_1.default.Router();
router.post('/nonce', security_1.authRateLimiter, (0, security_1.validate)([
    (0, express_validator_1.body)('walletAddress')
        .isString()
        .matches(/^0x[a-fA-F0-9]{40}$/)
        .withMessage('Invalid wallet address format')
]), async (req, res) => {
    try {
        const { walletAddress } = req.body;
        let user = await User_1.User.findOne({ walletAddress: walletAddress.toLowerCase() });
        if (!user) {
            user = new User_1.User({
                walletAddress: walletAddress.toLowerCase(),
                role: constants_1.UserRole.PATIENT,
                name: 'Unknown User',
                email: `${walletAddress.toLowerCase()}@temp.medlink`,
                verified: false
            });
        }
        const nonce = (0, auth_1.generateNonce)();
        user.nonce = nonce;
        await user.save();
        const message = (0, auth_1.generateSignatureMessage)(walletAddress, nonce);
        logger_1.logContext.auth(`Nonce generated for ${walletAddress}`, walletAddress, true);
        res.json({
            success: true,
            nonce,
            message,
            walletAddress: walletAddress.toLowerCase()
        });
    }
    catch (error) {
        logger_1.logger.error('Nonce generation error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to generate nonce'
        });
    }
});
router.post('/register', security_1.authRateLimiter, (0, security_1.validate)([
    (0, express_validator_1.body)('walletAddress')
        .isString()
        .matches(/^0x[a-fA-F0-9]{40}$/)
        .withMessage('Invalid wallet address format'),
    (0, express_validator_1.body)('signature')
        .isString()
        .notEmpty()
        .withMessage('Signature is required'),
    (0, express_validator_1.body)('message')
        .isString()
        .notEmpty()
        .withMessage('Message is required'),
    (0, express_validator_1.body)('name')
        .isString()
        .trim()
        .isLength({ min: 2, max: 50 })
        .matches(/^[a-zA-Z\s]+$/)
        .withMessage('Name must be 2-50 characters and contain only letters'),
    (0, express_validator_1.body)('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Valid email is required'),
    (0, express_validator_1.body)('phone')
        .optional()
        .isString()
        .matches(/^\+?[\d\s\-\(\)]+$/)
        .withMessage('Invalid phone number format'),
    (0, express_validator_1.body)('role')
        .optional()
        .isIn(Object.values(constants_1.UserRole))
        .withMessage('Invalid role'),
    (0, express_validator_1.body)('hospitalId')
        .optional()
        .isString()
        .trim()
]), auth_1.verifyWalletSignature, async (req, res) => {
    try {
        const { walletAddress, name, email, phone, role, hospitalId } = req.body;
        const existingUser = await User_1.User.findOne({
            $or: [
                { walletAddress: walletAddress.toLowerCase() },
                { email: email.toLowerCase() }
            ]
        });
        if (existingUser && existingUser.verified) {
            res.status(409).json({
                success: false,
                message: 'User already registered with this wallet or email'
            });
            return;
        }
        const userData = {
            walletAddress: walletAddress.toLowerCase(),
            name: name.trim(),
            email: email.toLowerCase(),
            phone: phone?.trim(),
            role: role || constants_1.UserRole.PATIENT,
            hospitalId: role === constants_1.UserRole.DOCTOR ? hospitalId?.trim() : undefined,
            verified: false
        };
        let user;
        if (existingUser) {
            Object.assign(existingUser, userData);
            user = await existingUser.save();
        }
        else {
            user = new User_1.User(userData);
            await user.save();
        }
        logger_1.logContext.auth(`User registered: ${walletAddress}`, walletAddress, true);
        res.status(201).json({
            success: true,
            message: 'User registered successfully. Awaiting admin verification.',
            user: user.toPublicProfile()
        });
    }
    catch (error) {
        logger_1.logger.error('User registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Registration failed'
        });
    }
});
router.post('/login', security_1.authRateLimiter, (0, security_1.validate)([
    (0, express_validator_1.body)('walletAddress')
        .isString()
        .matches(/^0x[a-fA-F0-9]{40}$/)
        .withMessage('Invalid wallet address format'),
    (0, express_validator_1.body)('signature')
        .isString()
        .notEmpty()
        .withMessage('Signature is required'),
    (0, express_validator_1.body)('message')
        .isString()
        .notEmpty()
        .withMessage('Message is required')
]), auth_1.verifyWalletSignature, async (req, res) => {
    try {
        const { walletAddress } = req.body;
        const user = await User_1.User.findOne({ walletAddress: walletAddress.toLowerCase() });
        if (!user) {
            logger_1.logContext.auth(`Login failed - user not found: ${walletAddress}`, walletAddress, false);
            res.status(404).json({
                success: false,
                message: 'User not registered'
            });
            return;
        }
        if (!user.verified) {
            logger_1.logContext.auth(`Login failed - user not verified: ${walletAddress}`, walletAddress, false);
            res.status(401).json({
                success: false,
                message: 'Account pending verification'
            });
            return;
        }
        await user.updateLastLogin();
        const token = (0, auth_1.generateToken)(user);
        logger_1.logContext.auth(`Login successful: ${walletAddress}`, walletAddress, true);
        res.json({
            success: true,
            message: 'Login successful',
            token,
            user: user.toPublicProfile()
        });
    }
    catch (error) {
        logger_1.logger.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Login failed'
        });
    }
});
router.get('/profile', auth_1.authenticate, async (req, res) => {
    try {
        if (!req.user) {
            res.status(401).json({
                success: false,
                message: 'Authentication required'
            });
            return;
        }
        res.json({
            success: true,
            user: req.user.toPublicProfile()
        });
    }
    catch (error) {
        logger_1.logger.error('Profile fetch error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch profile'
        });
    }
});
router.put('/profile', auth_1.authenticate, (0, security_1.validate)([
    (0, express_validator_1.body)('name')
        .optional()
        .isString()
        .trim()
        .isLength({ min: 2, max: 50 })
        .matches(/^[a-zA-Z\s]+$/)
        .withMessage('Name must be 2-50 characters and contain only letters'),
    (0, express_validator_1.body)('phone')
        .optional()
        .isString()
        .matches(/^\+?[\d\s\-\(\)]+$/)
        .withMessage('Invalid phone number format'),
    (0, express_validator_1.body)('hospitalId')
        .optional()
        .isString()
        .trim()
]), async (req, res) => {
    try {
        if (!req.user) {
            res.status(401).json({
                success: false,
                message: 'Authentication required'
            });
            return;
        }
        const { name, phone, hospitalId } = req.body;
        if (name)
            req.user.name = name.trim();
        if (phone)
            req.user.phone = phone.trim();
        if (hospitalId && req.user.role === constants_1.UserRole.DOCTOR) {
            req.user.hospitalId = hospitalId.trim();
        }
        await req.user.save();
        logger_1.logContext.auth(`Profile updated: ${req.user.walletAddress}`, req.user.walletAddress, true);
        res.json({
            success: true,
            message: 'Profile updated successfully',
            user: req.user.toPublicProfile()
        });
    }
    catch (error) {
        logger_1.logger.error('Profile update error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update profile'
        });
    }
});
router.post('/refresh', auth_1.authenticate, async (req, res) => {
    try {
        if (!req.user) {
            res.status(401).json({
                success: false,
                message: 'Authentication required'
            });
            return;
        }
        const token = (0, auth_1.generateToken)(req.user);
        res.json({
            success: true,
            token,
            user: req.user.toPublicProfile()
        });
    }
    catch (error) {
        logger_1.logger.error('Token refresh error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to refresh token'
        });
    }
});
exports.default = router;
//# sourceMappingURL=auth.js.map