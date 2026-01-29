"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logContext = exports.morganFormat = exports.logger = void 0;
const winston_1 = __importDefault(require("winston"));
const path_1 = __importDefault(require("path"));
const logLevels = {
    error: 0,
    warn: 1,
    info: 2,
    http: 3,
    debug: 4,
};
const logColors = {
    error: 'red',
    warn: 'yellow',
    info: 'green',
    http: 'magenta',
    debug: 'blue',
};
winston_1.default.addColors(logColors);
const consoleFormat = winston_1.default.format.combine(winston_1.default.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), winston_1.default.format.colorize({ all: true }), winston_1.default.format.printf((info) => {
    return `${info.timestamp} [${info.level}]: ${info.message}`;
}));
const fileFormat = winston_1.default.format.combine(winston_1.default.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), winston_1.default.format.errors({ stack: true }), winston_1.default.format.json());
const logDir = path_1.default.join(process.cwd(), 'logs');
const transports = [
    new winston_1.default.transports.Console({
        level: process.env.LOG_LEVEL || 'info',
        format: consoleFormat,
    }),
    new winston_1.default.transports.File({
        level: 'info',
        filename: path_1.default.join(logDir, 'medlink-combined.log'),
        format: fileFormat,
        maxsize: 5242880,
        maxFiles: 5,
    }),
    new winston_1.default.transports.File({
        level: 'error',
        filename: path_1.default.join(logDir, 'medlink-error.log'),
        format: fileFormat,
        maxsize: 5242880,
        maxFiles: 5,
    }),
];
exports.logger = winston_1.default.createLogger({
    levels: logLevels,
    transports,
    exitOnError: false,
    exceptionHandlers: [
        new winston_1.default.transports.File({
            filename: path_1.default.join(logDir, 'medlink-exceptions.log'),
            format: fileFormat,
        }),
    ],
    rejectionHandlers: [
        new winston_1.default.transports.File({
            filename: path_1.default.join(logDir, 'medlink-rejections.log'),
            format: fileFormat,
        }),
    ],
});
exports.morganFormat = process.env.NODE_ENV === 'production'
    ? 'combined'
    : ':method :url :status :res[content-length] - :response-time ms';
exports.logContext = {
    blockchain: (message, txHash, gasUsed) => {
        exports.logger.info(`🔗 BLOCKCHAIN: ${message}`, {
            context: 'blockchain',
            txHash,
            gasUsed,
            timestamp: new Date().toISOString(),
        });
    },
    auth: (message, walletAddress, success = true) => {
        exports.logger.info(`🔐 AUTH: ${message}`, {
            context: 'authentication',
            walletAddress: walletAddress ? walletAddress.substring(0, 8) + '...' : undefined,
            success,
            timestamp: new Date().toISOString(),
        });
    },
    api: (method, endpoint, statusCode, responseTime, userAddress) => {
        exports.logger.http(`🌐 API: ${method} ${endpoint} ${statusCode} ${responseTime}ms`, {
            context: 'api',
            method,
            endpoint,
            statusCode,
            responseTime,
            userAddress: userAddress ? userAddress.substring(0, 8) + '...' : undefined,
            timestamp: new Date().toISOString(),
        });
    },
    security: (event, severity, details) => {
        const logLevel = severity === 'critical' || severity === 'high' ? 'error' : 'warn';
        exports.logger[logLevel](`🔒 SECURITY: ${event}`, {
            context: 'security',
            severity,
            details,
            timestamp: new Date().toISOString(),
        });
    },
    database: (operation, collection, success, details) => {
        exports.logger.info(`💾 DATABASE: ${operation} on ${collection}`, {
            context: 'database',
            operation,
            collection,
            success,
            details,
            timestamp: new Date().toISOString(),
        });
    },
    performance: (metric, value, unit) => {
        exports.logger.info(`⚡ PERFORMANCE: ${metric}: ${value}${unit}`, {
            context: 'performance',
            metric,
            value,
            unit,
            timestamp: new Date().toISOString(),
        });
    },
};
const fs_1 = __importDefault(require("fs"));
if (!fs_1.default.existsSync(logDir)) {
    fs_1.default.mkdirSync(logDir, { recursive: true });
}
//# sourceMappingURL=logger.js.map