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
        let token;
        if (req.headers.authorization) {
            token = req.headers.authorization;
        }
        else if (req.headers['x-access-token']) {
            token = req.headers['x-access-token'];
        }
        else if (req.cookies?.token) {
            token = req.cookies.token;
        }
        else if (req.query?.token) {
            token = req.query.token;
        }
        console.info('[AUTH] Token parse attempt:', token ? token.slice(0, 8) + '...' : 'NO TOKEN');
        if (!token) {
            console.warn('[AUTH] No token provided');
            res.status(401).json({
                success: false,
                error: 'Token missing',
                code: 'AUTH_NO_TOKEN',
                message: 'No token provided'
            });
            return;
        }
        token = String(token).trim();
        token = token.replace(/^["']|["']$/g, '');
        if (/^Bearer\s+/i.test(token)) {
            token = token.replace(/^Bearer\s+/i, '');
        }
        token = token.replace(/^metamask[:\s]?/i, '');
        token = token.replace(/^["']|["']$/g, '');
        console.info('[AUTH] Normalized token:', token.slice(0, 8) + '...');
        if (token === 'metamask-authenticated' && process.env.NODE_ENV === 'development') {
            console.info(`⚠️ DEV MODE: Bypassing authentication`);
            const walletAddress = req.headers['x-wallet-address'] || '0x31f29a8490c37b3ab3831a9ce8c8964482d79668';
            console.info(`[DEV MODE] Using wallet address: ${walletAddress}`);
            let user = await User_1.User.findByWallet(walletAddress.toLowerCase());
            if (!user) {
                user = new User_1.User({
                    walletAddress: walletAddress.toLowerCase(),
                    role: constants_1.UserRole.ADMIN,
                    name: 'Dev Admin',
                    email: `${walletAddress}@dev.local`,
                    verified: true
                });
                await user.save();
                console.info(`[DEV MODE] Created development user: ${walletAddress}`);
            }
            req.user = user;
            req.walletAddress = user.walletAddress;
            console.info(`[DEV MODE] Authenticated user: ${user.walletAddress} (${user.role})`);
            next();
            return;
        }
        try {
            const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
            console.info(`[AUTH] JWT validated for wallet: ${decoded.walletAddress} role: ${decoded.role}`);
            const user = await User_1.User.findByWallet(decoded.walletAddress);
            if (!user) {
                console.warn(`[AUTH] User not found for wallet: ${decoded.walletAddress}`);
                res.status(401).json({
                    success: false,
                    error: 'Invalid token',
                    code: 'AUTH_USER_NOT_FOUND',
                    message: 'User not found'
                });
                return;
            }
            if (!user.verified) {
                console.warn(`[AUTH] Unverified user attempted access: ${user.walletAddress}`);
                res.status(401).json({
                    success: false,
                    error: 'Invalid token',
                    code: 'AUTH_USER_UNVERIFIED',
                    message: 'User account not verified'
                });
                return;
            }
            req.user = user;
            req.walletAddress = user.walletAddress;
            console.info(`[AUTH] ✅ Authenticated user: ${user.walletAddress} (${user.role})`);
            next();
        }
        catch (jwtError) {
            console.error('[AUTH] JWT validation failed:', jwtError.message);
            console.error('[AUTH] Error type:', jwtError.name);
            if (jwtError instanceof jsonwebtoken_1.default.JsonWebTokenError) {
                res.status(401).json({
                    success: false,
                    error: 'Invalid token',
                    code: jwtError.name === 'JsonWebTokenError' && jwtError.message === 'jwt malformed' ? 'AUTH_JWT_MALFORMED' : 'AUTH_INVALID_TOKEN',
                    reason: jwtError.message,
                    message: `Invalid token: ${jwtError.message}`
                });
            }
            else if (jwtError instanceof jsonwebtoken_1.default.TokenExpiredError) {
                res.status(401).json({
                    success: false,
                    error: 'Token expired',
                    code: 'AUTH_TOKEN_EXPIRED',
                    reason: jwtError.message,
                    message: 'Token expired'
                });
            }
            else {
                throw jwtError;
            }
        }
    }
    catch (error) {
        console.error('[AUTH] Authentication error:', error);
        res.status(500).json({
            success: false,
            error: 'Invalid token',
            code: 'AUTH_ERROR',
            message: 'Authentication failed'
        });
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
        if (signature === 'dev-signature' && process.env.NODE_ENV === 'development') {
            console.info(`⚠️ DEV MODE: Bypassing signature verification for ${walletAddress}`);
            next();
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