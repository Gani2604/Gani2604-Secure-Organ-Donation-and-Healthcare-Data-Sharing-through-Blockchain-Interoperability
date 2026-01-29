"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticateToken = exports.optionalAuth = exports.requireOwnership = exports.generateSignatureMessage = exports.generateNonce = exports.generateToken = exports.verifyWalletSignature = exports.requireRole = exports.authenticate = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const User_1 = require("../models/User");
const constants_1 = require("../config/constants");
const logger_1 = require("../utils/logger");
const blockchain_1 = require("../config/blockchain");
const authenticate = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            res.status(401).json({
                success: false,
                message: 'No token provided'
            });
            return;
        }
        const token = authHeader.substring(7);
        const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
        const user = await User_1.User.findByWallet(decoded.walletAddress);
        if (!user) {
            res.status(401).json({
                success: false,
                message: 'User not found'
            });
            return;
        }
        if (!user.verified) {
            res.status(401).json({
                success: false,
                message: 'User account not verified'
            });
            return;
        }
        req.user = user;
        req.walletAddress = user.walletAddress;
        logger_1.logger.info(`Authenticated user: ${user.walletAddress} (${user.role})`);
        next();
    }
    catch (error) {
        if (error instanceof jsonwebtoken_1.default.JsonWebTokenError) {
            res.status(401).json({
                success: false,
                message: 'Invalid token'
            });
        }
        else if (error instanceof jsonwebtoken_1.default.TokenExpiredError) {
            res.status(401).json({
                success: false,
                message: 'Token expired'
            });
        }
        else {
            logger_1.logger.error('Authentication error:', error);
            res.status(500).json({
                success: false,
                message: 'Authentication failed'
            });
        }
    }
};
exports.authenticate = authenticate;
const requireRole = (allowedRoles) => {
    return (req, res, next) => {
        try {
            if (!req.user) {
                res.status(401).json({
                    success: false,
                    message: 'Authentication required'
                });
                return;
            }
            if (!allowedRoles.includes(req.user.role)) {
                logger_1.logger.warn(`Access denied for ${req.user.walletAddress} - Required: ${allowedRoles}, Has: ${req.user.role}`);
                res.status(403).json({
                    success: false,
                    message: 'Insufficient permissions',
                    required: allowedRoles,
                    current: req.user.role
                });
                return;
            }
            next();
        }
        catch (error) {
            logger_1.logger.error('Authorization error:', error);
            res.status(500).json({
                success: false,
                message: 'Authorization failed'
            });
        }
    };
};
exports.requireRole = requireRole;
const verifyWalletSignature = (req, res, next) => {
    try {
        const { walletAddress, signature, message } = req.body;
        if (!walletAddress || !signature || !message) {
            res.status(400).json({
                success: false,
                message: 'Missing required fields: walletAddress, signature, message'
            });
            return;
        }
        const isValid = blockchain_1.blockchainConfig.verifySignature(message, signature, walletAddress);
        if (!isValid) {
            logger_1.logger.warn(`Invalid signature for wallet: ${walletAddress}`);
            res.status(401).json({
                success: false,
                message: 'Invalid wallet signature'
            });
            return;
        }
        logger_1.logger.info(`Valid signature verified for wallet: ${walletAddress}`);
        next();
    }
    catch (error) {
        logger_1.logger.error('Signature verification error:', error);
        res.status(500).json({
            success: false,
            message: 'Signature verification failed'
        });
    }
};
exports.verifyWalletSignature = verifyWalletSignature;
const generateToken = (user) => {
    const payload = {
        walletAddress: user.walletAddress,
        role: user.role,
        iss: constants_1.JWT_CONFIG.ISSUER,
        aud: constants_1.JWT_CONFIG.AUDIENCE
    };
    return jsonwebtoken_1.default.sign(payload, process.env.JWT_SECRET, {
        expiresIn: constants_1.JWT_CONFIG.EXPIRES_IN,
        algorithm: constants_1.JWT_CONFIG.ALGORITHM
    });
};
exports.generateToken = generateToken;
const generateNonce = () => {
    return Math.floor(Math.random() * 1000000).toString();
};
exports.generateNonce = generateNonce;
const generateSignatureMessage = (walletAddress, nonce) => {
    const timestamp = new Date().toISOString();
    return `MedLink Authentication Request
  
Wallet Address: ${walletAddress}
Nonce: ${nonce}
Timestamp: ${timestamp}

By signing this message, you are authenticating with the MedLink platform.
This signature will not trigger any blockchain transaction or cost any gas fees.`;
};
exports.generateSignatureMessage = generateSignatureMessage;
const requireOwnership = (addressField = 'walletAddress') => {
    return (req, res, next) => {
        try {
            if (!req.user) {
                res.status(401).json({
                    success: false,
                    message: 'Authentication required'
                });
                return;
            }
            const resourceAddress = req.params[addressField] || req.body[addressField];
            if (!resourceAddress) {
                res.status(400).json({
                    success: false,
                    message: `Missing ${addressField} parameter`
                });
                return;
            }
            if (req.user.role === constants_1.UserRole.ADMIN) {
                next();
                return;
            }
            if (req.user.walletAddress.toLowerCase() !== resourceAddress.toLowerCase()) {
                logger_1.logger.warn(`Ownership check failed for ${req.user.walletAddress} accessing ${resourceAddress}`);
                res.status(403).json({
                    success: false,
                    message: 'Access denied - you can only access your own resources'
                });
                return;
            }
            next();
        }
        catch (error) {
            logger_1.logger.error('Ownership check error:', error);
            res.status(500).json({
                success: false,
                message: 'Ownership verification failed'
            });
        }
    };
};
exports.requireOwnership = requireOwnership;
const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            next();
            return;
        }
        const token = authHeader.substring(7);
        try {
            const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
            const user = await User_1.User.findByWallet(decoded.walletAddress);
            if (user && user.verified) {
                req.user = user;
                req.walletAddress = user.walletAddress;
            }
        }
        catch (error) {
            logger_1.logger.debug('Optional auth token error (ignored):', error);
        }
        next();
    }
    catch (error) {
        logger_1.logger.error('Optional auth error:', error);
        next();
    }
};
exports.optionalAuth = optionalAuth;
exports.authenticateToken = exports.authenticate;
//# sourceMappingURL=auth.js.map