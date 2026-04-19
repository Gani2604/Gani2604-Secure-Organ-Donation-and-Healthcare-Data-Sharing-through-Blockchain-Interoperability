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
        let user = await User_1.User.findOne({ walletAddress: walletAddress.toLowerCase() });
        if (!user) {
            if (process.env.NODE_ENV === 'development') {
                console.info(`⚠️ DEV MODE: Auto-creating user for ${walletAddress}`);
                const bodyEmail = req.body?.email;
                const devNotificationEmail = process.env.DEV_NOTIFICATION_EMAIL;
                const resolvedEmail = (typeof bodyEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bodyEmail) && bodyEmail) ||
                    (typeof devNotificationEmail === 'string' && devNotificationEmail.trim() ? devNotificationEmail.trim() : '') ||
                    `${walletAddress.toLowerCase()}@dev.local`;
                if (resolvedEmail.endsWith('@dev.local')) {
                    console.warn('⚠️ DEV MODE: User auto-created with a non-deliverable @dev.local email. Set DEV_NOTIFICATION_EMAIL to receive emails.');
                }
                user = new User_1.User({
                    walletAddress: walletAddress.toLowerCase(),
                    role: constants_1.UserRole.ADMIN,
                    name: 'Dev User',
                    email: resolvedEmail,
                    verified: true
                });
                await user.save();
                console.info(`✅ DEV MODE: Created and verified user: ${walletAddress}`);
            }
            else {
                logger_1.logContext.auth(`Login failed - user not found: ${walletAddress}`, walletAddress, false);
                res.status(404).json({
                    success: false,
                    message: 'User not registered'
                });
                return;
            }
        }
        if (!user.verified && process.env.NODE_ENV === 'development') {
            console.info(`⚠️ DEV MODE: Auto-verifying user ${walletAddress}`);
            user.verified = true;
            await user.save();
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
        console.info(`✅ Generated JWT token for ${walletAddress} (${user.role}): ${token.slice(0, 20)}...`);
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
    (0, express_validator_1.body)('email')
        .optional()
        .isString()
        .trim()
        .isEmail()
        .withMessage('Invalid email format'),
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
        const { email, name, phone, hospitalId } = req.body;
        if (email) {
            const normalizedEmail = String(email).toLowerCase();
            const existing = await User_1.User.findOne({ email: normalizedEmail, _id: { $ne: req.user._id } });
            if (existing) {
                res.status(400).json({
                    success: false,
                    message: 'Email is already in use'
                });
                return;
            }
            req.user.email = normalizedEmail;
        }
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