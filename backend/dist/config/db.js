"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.dbConfig = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const logger_1 = require("../utils/logger");
class DatabaseConfig {
    constructor() {
        this.isConnected = false;
    }
    static getInstance() {
        if (!DatabaseConfig.instance) {
            DatabaseConfig.instance = new DatabaseConfig();
        }
        return DatabaseConfig.instance;
    }
    async connect() {
        try {
            if (this.isConnected) {
                logger_1.logger.info('Already connected to MongoDB');
                return;
            }
            const mongoUri = process.env.MONGODB_URI;
            if (!mongoUri) {
                throw new Error('MONGODB_URI is not defined in environment variables');
            }
            const options = {
                maxPoolSize: 10,
                serverSelectionTimeoutMS: 5000,
                socketTimeoutMS: 45000,
                family: 4,
                retryWrites: true
            };
            await mongoose_1.default.connect(mongoUri, options);
            this.isConnected = true;
            logger_1.logger.info('✅ Connected to MongoDB Atlas successfully');
            mongoose_1.default.connection.on('error', (error) => {
                logger_1.logger.error('❌ MongoDB connection error:', error);
                this.isConnected = false;
            });
            mongoose_1.default.connection.on('disconnected', () => {
                logger_1.logger.warn('⚠️ MongoDB disconnected');
                this.isConnected = false;
            });
            mongoose_1.default.connection.on('reconnected', () => {
                logger_1.logger.info('🔄 MongoDB reconnected');
                this.isConnected = true;
            });
        }
        catch (error) {
            logger_1.logger.error('❌ Failed to connect to MongoDB:', error);
            throw error;
        }
    }
    async disconnect() {
        try {
            if (!this.isConnected) {
                return;
            }
            await mongoose_1.default.disconnect();
            this.isConnected = false;
            logger_1.logger.info('✅ Disconnected from MongoDB successfully');
        }
        catch (error) {
            logger_1.logger.error('❌ Error disconnecting from MongoDB:', error);
            throw error;
        }
    }
    getConnectionStatus() {
        return this.isConnected;
    }
    async healthCheck() {
        try {
            if (!this.isConnected) {
                return { status: 'error', message: 'Database not connected' };
            }
            const dbObj = mongoose_1.default.connection.db;
            if (!dbObj) {
                return { status: 'error', message: 'Database not initialized' };
            }
            await dbObj.admin().ping();
            const dbname = dbObj.databaseName || 'unknown';
            return {
                status: 'healthy',
                message: `Connected to ${dbname}`
            };
        }
        catch (error) {
            return {
                status: 'error',
                message: `Database health check failed: ${error}`
            };
        }
    }
}
exports.dbConfig = DatabaseConfig.getInstance();
//# sourceMappingURL=db.js.map