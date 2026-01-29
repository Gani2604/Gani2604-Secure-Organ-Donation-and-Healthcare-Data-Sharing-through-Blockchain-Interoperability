import winston from 'winston';
import path from 'path';

/**
 * Winston Logger Configuration
 * Provides structured logging for the MedLink Backend API
 */

// Define log levels
const logLevels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// Define log colors
const logColors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'blue',
};

// Add colors to winston
winston.addColors(logColors);

// Log format for console output
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.colorize({ all: true }),
  winston.format.printf((info) => {
    return `${info.timestamp} [${info.level}]: ${info.message}`;
  })
);

// Log format for file output
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Create logs directory if it doesn't exist
const logDir = path.join(process.cwd(), 'logs');

// Define transports
const transports = [
  // Console transport
  new winston.transports.Console({
    level: process.env.LOG_LEVEL || 'info',
    format: consoleFormat,
  }),
  
  // File transport for all logs
  new winston.transports.File({
    level: 'info',
    filename: path.join(logDir, 'medlink-combined.log'),
    format: fileFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
  }),
  
  // Separate file for error logs
  new winston.transports.File({
    level: 'error',
    filename: path.join(logDir, 'medlink-error.log'),
    format: fileFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
  }),
];

// Create logger instance
export const logger = winston.createLogger({
  levels: logLevels,
  transports,
  exitOnError: false,
  // Handle uncaught exceptions
  exceptionHandlers: [
    new winston.transports.File({
      filename: path.join(logDir, 'medlink-exceptions.log'),
      format: fileFormat,
    }),
  ],
  // Handle unhandled promise rejections
  rejectionHandlers: [
    new winston.transports.File({
      filename: path.join(logDir, 'medlink-rejections.log'),
      format: fileFormat,
    }),
  ],
});

/**
 * Morgan HTTP request logger middleware
 */
export const morganFormat = process.env.NODE_ENV === 'production' 
  ? 'combined' 
  : ':method :url :status :res[content-length] - :response-time ms';

/**
 * Custom logging functions for specific contexts
 */
export const logContext = {
  /**
   * Log blockchain transactions
   */
  blockchain: (message: string, txHash?: string, gasUsed?: string) => {
    logger.info(`🔗 BLOCKCHAIN: ${message}`, {
      context: 'blockchain',
      txHash,
      gasUsed,
      timestamp: new Date().toISOString(),
    });
  },

  /**
   * Log authentication events
   */
  auth: (message: string, walletAddress?: string, success: boolean = true) => {
    logger.info(`🔐 AUTH: ${message}`, {
      context: 'authentication',
      walletAddress: walletAddress ? walletAddress.substring(0, 8) + '...' : undefined,
      success,
      timestamp: new Date().toISOString(),
    });
  },

  /**
   * Log API requests
   */
  api: (method: string, endpoint: string, statusCode: number, responseTime: number, userAddress?: string) => {
    logger.http(`🌐 API: ${method} ${endpoint} ${statusCode} ${responseTime}ms`, {
      context: 'api',
      method,
      endpoint,
      statusCode,
      responseTime,
      userAddress: userAddress ? userAddress.substring(0, 8) + '...' : undefined,
      timestamp: new Date().toISOString(),
    });
  },

  /**
   * Log security events
   */
  security: (event: string, severity: 'low' | 'medium' | 'high' | 'critical', details?: any) => {
    const logLevel = severity === 'critical' || severity === 'high' ? 'error' : 'warn';
    logger[logLevel](`🔒 SECURITY: ${event}`, {
      context: 'security',
      severity,
      details,
      timestamp: new Date().toISOString(),
    });
  },

  /**
   * Log database operations
   */
  database: (operation: string, collection: string, success: boolean, details?: any) => {
    logger.info(`💾 DATABASE: ${operation} on ${collection}`, {
      context: 'database',
      operation,
      collection,
      success,
      details,
      timestamp: new Date().toISOString(),
    });
  },

  /**
   * Log performance metrics
   */
  performance: (metric: string, value: number, unit: string) => {
    logger.info(`⚡ PERFORMANCE: ${metric}: ${value}${unit}`, {
      context: 'performance',
      metric,
      value,
      unit,
      timestamp: new Date().toISOString(),
    });
  },
};

// Create logs directory on startup
import fs from 'fs';
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}