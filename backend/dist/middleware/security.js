"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.apiVersioning = exports.notFoundHandler = exports.errorHandler = exports.requestLogger = exports.compressionMiddleware = exports.parameterPollutionProtection = exports.sanitizeData = exports.securityHeaders = exports.corsOptions = exports.authRateLimiter = exports.rateLimiter = exports.validate = void 0;
const express_validator_1 = require("express-validator");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const helmet_1 = __importDefault(require("helmet"));
const compression_1 = __importDefault(require("compression"));
const express_mongo_sanitize_1 = __importDefault(require("express-mongo-sanitize"));
const xss_1 = __importDefault(require("xss"));
const hpp_1 = __importDefault(require("hpp"));
const logger_1 = require("../utils/logger");
const constants_1 = require("../config/constants");
const validate = (validations) => {
    return async (req, res, next) => {
        await Promise.all(validations.map(validation => validation.run(req)));
        const errors = (0, express_validator_1.validationResult)(req);
        if (errors.isEmpty()) {
            next();
            return;
        }
        const formattedErrors = errors.array().map(error => ({
            field: error.type === 'field' ? error.path : error.type,
            message: error.msg,
            value: error.type === 'field' ? error.value : undefined
        }));
        logger_1.logger.warn('Validation failed:', { errors: formattedErrors, body: req.body });
        res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: formattedErrors
        });
    };
};
exports.validate = validate;
exports.rateLimiter = (0, express_rate_limit_1.default)({
    windowMs: constants_1.RATE_LIMIT_CONFIG.WINDOW_MS,
    max: constants_1.RATE_LIMIT_CONFIG.MAX_REQUESTS,
    message: {
        success: false,
        message: 'Too many requests, please try again later',
        retryAfter: Math.ceil(constants_1.RATE_LIMIT_CONFIG.WINDOW_MS / 1000)
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
        if (req.path === '/health' || req.path === '/api/health')
            return true;
        if (/^\/api\/notifications\/0x[a-fA-F0-9]{40}\/unread-count$/.test(req.path))
            return true;
        return false;
    }
});
exports.authRateLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: {
        success: false,
        message: 'Too many authentication attempts, please try again later',
        retryAfter: 900
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    skipFailedRequests: false
});
exports.corsOptions = {
    origin: (origin, callback) => {
        const allowedOrigins = [
            process.env.CORS_ORIGIN || 'http://localhost:3000',
            'http://localhost:3001',
            'http://127.0.0.1:3000',
            'http://127.0.0.1:3001'
        ];
        if (!origin) {
            callback(null, true);
            return;
        }
        if (allowedOrigins.includes(origin)) {
            callback(null, true);
        }
        else {
            logger_1.logger.warn(`CORS blocked origin: ${origin}`);
            callback(new Error('Not allowed by CORS'));
        }
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
        'Origin',
        'X-Requested-With',
        'Content-Type',
        'Accept',
        'Authorization',
        'x-patient-address',
        'X-Patient-Address',
        'X-API-Key',
        'API-Version',
        'api-version',
        'x-wallet-address',
        'X-Wallet-Address'
    ],
    credentials: true,
    maxAge: 86400
};
exports.securityHeaders = (0, helmet_1.default)({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'"],
            fontSrc: ["'self'"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"]
        }
    },
    crossOriginEmbedderPolicy: false,
    hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true
    }
});
const sanitizeData = (req, res, next) => {
    try {
        (0, express_mongo_sanitize_1.default)()(req, res, () => {
            if (req.body) {
                req.body = sanitizeObject(req.body);
            }
            if (req.query) {
                req.query = sanitizeObject(req.query);
            }
            if (req.params) {
                req.params = sanitizeObject(req.params);
            }
            next();
        });
    }
    catch (error) {
        logger_1.logger.error('Data sanitization error:', error);
        res.status(500).json({
            success: false,
            message: 'Data processing error'
        });
    }
};
exports.sanitizeData = sanitizeData;
const sanitizeObject = (obj) => {
    if (obj === null || obj === undefined) {
        return obj;
    }
    if (typeof obj === 'string') {
        return (0, xss_1.default)(obj);
    }
    if (Array.isArray(obj)) {
        return obj.map(sanitizeObject);
    }
    if (typeof obj === 'object') {
        const sanitized = {};
        for (const key in obj) {
            if (obj.hasOwnProperty(key)) {
                sanitized[key] = sanitizeObject(obj[key]);
            }
        }
        return sanitized;
    }
    return obj;
};
exports.parameterPollutionProtection = (0, hpp_1.default)({
    whitelist: ['sort', 'fields', 'page', 'limit', 'bloodType', 'organType', 'status']
});
exports.compressionMiddleware = (0, compression_1.default)({
    level: 6,
    threshold: 1024,
    filter: (req, res) => {
        if (req.headers['x-no-compression']) {
            return false;
        }
        return compression_1.default.filter(req, res);
    }
});
const requestLogger = (req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        const logData = {
            method: req.method,
            url: req.originalUrl,
            status: res.statusCode,
            duration: `${duration}ms`,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            contentLength: res.get('Content-Length') || 0
        };
        if (res.statusCode >= 400) {
            logger_1.logger.warn('HTTP Error', logData);
        }
        else {
            logger_1.logger.info('HTTP Request', logData);
        }
    });
    next();
};
exports.requestLogger = requestLogger;
const errorHandler = (error, req, res, next) => {
    logger_1.logger.error('Unhandled error:', {
        error: error.message,
        stack: error.stack,
        url: req.originalUrl,
        method: req.method,
        ip: req.ip
    });
    const isDevelopment = process.env.NODE_ENV === 'development';
    res.status(500).json({
        success: false,
        message: 'Internal server error',
        ...(isDevelopment && { error: error.message, stack: error.stack })
    });
};
exports.errorHandler = errorHandler;
const notFoundHandler = (req, res) => {
    logger_1.logger.warn(`404 - Route not found: ${req.method} ${req.originalUrl}`);
    res.status(404).json({
        success: false,
        message: 'Route not found',
        path: req.originalUrl,
        method: req.method
    });
};
exports.notFoundHandler = notFoundHandler;
const apiVersioning = (req, res, next) => {
    const version = req.headers['api-version'] || '1.0';
    req.headers['api-version'] = version;
    res.setHeader('API-Version', version);
    next();
};
exports.apiVersioning = apiVersioning;
//# sourceMappingURL=security.js.map