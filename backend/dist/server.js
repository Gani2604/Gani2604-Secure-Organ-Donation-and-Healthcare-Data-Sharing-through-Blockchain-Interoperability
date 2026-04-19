"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../.env') });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const morgan_1 = __importDefault(require("morgan"));
const http_1 = __importDefault(require("http"));
const db_1 = require("./config/db");
const blockchain_1 = require("./config/blockchain");
const logger_1 = require("./utils/logger");
const blockchain_2 = require("./utils/blockchain");
const indexer_1 = require("./workers/indexer");
const websocket_1 = require("./services/websocket");
const email_1 = require("./services/email");
const security_1 = require("./middleware/security");
const auth_1 = require("./middleware/auth");
const auth_2 = __importDefault(require("./routes/auth"));
const donors_1 = __importDefault(require("./routes/donors"));
const requests_1 = __importDefault(require("./routes/requests"));
const ehr_1 = __importDefault(require("./routes/ehr"));
const zkp_1 = __importDefault(require("./routes/zkp"));
const zkp_patient_doctor_routes_1 = __importDefault(require("./routes/zkp-patient-doctor.routes"));
const fhir_1 = __importDefault(require("./routes/fhir"));
const admin_1 = __importDefault(require("./routes/admin"));
const match_1 = __importDefault(require("./routes/match"));
const tx_1 = __importDefault(require("./routes/tx"));
const profile_1 = __importDefault(require("./routes/profile"));
const notifications_1 = __importDefault(require("./routes/notifications"));
const patient_1 = __importDefault(require("./routes/patient"));
const doctor_1 = __importDefault(require("./routes/doctor"));
const allocations_1 = __importDefault(require("./routes/allocations"));
const notes_1 = __importDefault(require("./routes/notes"));
const interHospitalRoutes_1 = __importDefault(require("./routes/interHospitalRoutes"));
const inter_hospital_routes_1 = __importDefault(require("./routes/inter-hospital.routes"));
const public_1 = __importDefault(require("./routes/public"));
class MedLinkServer {
    constructor() {
        this.app = (0, express_1.default)();
        this.httpServer = http_1.default.createServer(this.app);
        this.port = parseInt(process.env.PORT || '5000');
        this.initializeMiddleware();
        this.initializeRoutes();
        this.initializeErrorHandling();
    }
    initializeMiddleware() {
        this.app.use(security_1.apiVersioning);
        this.app.use(security_1.securityHeaders);
        this.app.use((0, cors_1.default)(security_1.corsOptions));
        this.app.use(security_1.compressionMiddleware);
        this.app.use((0, morgan_1.default)(logger_1.morganFormat));
        this.app.use(security_1.requestLogger);
        this.app.use(security_1.rateLimiter);
        this.app.use(express_1.default.json({ limit: '25mb' }));
        this.app.use(express_1.default.urlencoded({ extended: true, limit: '25mb' }));
        this.app.use(security_1.sanitizeData);
        this.app.use(security_1.parameterPollutionProtection);
        this.app.set('trust proxy', 1);
    }
    initializeRoutes() {
        this.app.get('/health', this.healthCheck.bind(this));
        this.app.get('/api/health', this.healthCheck.bind(this));
        this.app.get('/api/debug/token', auth_1.authenticate, (req, res) => {
            const authHeader = req.headers.authorization || req.headers['x-access-token'] || req.cookies?.token || req.query?.token;
            res.json({
                tokenPreview: authHeader ? String(authHeader).slice(0, 16) + '...' : null,
                user: req.user ? {
                    walletAddress: req.user.walletAddress,
                    role: req.user.role
                } : null
            });
        });
        this.app.use('/api/auth', auth_2.default);
        this.app.use('/api/donors', donors_1.default);
        this.app.use('/api/requests', requests_1.default);
        this.app.use('/api/ehr', ehr_1.default);
        this.app.use('/api/match', match_1.default);
        this.app.use('/api/tx', tx_1.default);
        this.app.use('/api/zkp', zkp_1.default);
        this.app.use('/api/zkp-patient-doctor', zkp_patient_doctor_routes_1.default);
        this.app.use('/api/fhir', fhir_1.default);
        this.app.use('/api/admin', admin_1.default);
        this.app.use('/api/public', public_1.default);
        this.app.use('/api/profile', profile_1.default);
        this.app.use('/api/notifications', notifications_1.default);
        this.app.use('/api/patient', patient_1.default);
        this.app.use('/api/doctor', doctor_1.default);
        this.app.use('/api/allocations', allocations_1.default);
        this.app.use('/api/notes', notes_1.default);
        this.app.use('/api/interhospital', interHospitalRoutes_1.default);
        this.app.use('/api/inter-hospital', inter_hospital_routes_1.default);
        this.app.get('/api', this.apiInfo.bind(this));
        this.app.get('/', this.rootEndpoint.bind(this));
    }
    initializeErrorHandling() {
        this.app.use(security_1.notFoundHandler);
        this.app.use(security_1.errorHandler);
    }
    async healthCheck(req, res) {
        try {
            const dbHealth = await db_1.dbConfig.healthCheck();
            const blockchainHealth = await blockchain_1.blockchainConfig.healthCheck();
            const systemInfo = {
                timestamp: new Date().toISOString(),
                uptime: process.uptime(),
                memory: process.memoryUsage(),
                version: process.version,
                env: process.env.NODE_ENV || 'development'
            };
            const healthStatus = {
                status: 'healthy',
                timestamp: new Date().toISOString(),
                services: {
                    api: { status: 'healthy', message: 'API server running' },
                    database: dbHealth,
                    blockchain: blockchainHealth
                },
                system: systemInfo
            };
            const isHealthy = dbHealth.status === 'healthy' && blockchainHealth.status === 'healthy';
            res.status(isHealthy ? 200 : 503).json(healthStatus);
        }
        catch (error) {
            logger_1.logger.error('Health check error:', error);
            res.status(503).json({
                status: 'unhealthy',
                timestamp: new Date().toISOString(),
                error: 'Health check failed'
            });
        }
    }
    apiInfo(req, res) {
        res.json({
            name: 'MedLink Backend API',
            version: '1.0.0',
            description: 'Healthcare Data Management with Blockchain Integration',
            author: 'MedLink Team',
            endpoints: {
                health: '/health',
                authentication: '/api/auth',
                donors: '/api/donors',
                organRequests: '/api/requests',
                ehrManagement: '/api/ehr',
                zkProofs: '/api/zkp',
                fhirInterop: '/api/fhir',
                administration: '/api/admin'
            },
            documentation: 'See README.md for complete API documentation',
            timestamp: new Date().toISOString()
        });
    }
    rootEndpoint(req, res) {
        res.json({
            message: 'Welcome to MedLink Backend API',
            version: '1.0.0',
            description: 'Secure Organ Donation and Healthcare Data Sharing through Blockchain Interoperability',
            api: '/api',
            health: '/health',
            timestamp: new Date().toISOString()
        });
    }
    async initializeConnections() {
        try {
            logger_1.logger.info('🚀 Initializing MedLink Backend API...');
            logger_1.logger.info('📊 Connecting to MongoDB...');
            await db_1.dbConfig.connect();
            logger_1.logger.info('🔗 Initializing blockchain configuration...');
            await blockchain_1.blockchainConfig.initialize();
            logger_1.logger.info('🔌 Initializing WebSocket server...');
            websocket_1.websocketService.initialize(this.httpServer);
            logger_1.logger.info('📧 Initializing email service...');
            await email_1.emailService.initialize();
            try {
                logger_1.logger.info('👂 Setting up blockchain event listeners...');
                await blockchain_2.BlockchainService.setupEventListeners();
            }
            catch (error) {
                logger_1.logger.warn('⚠️ Blockchain event listeners not available - running in offline mode');
            }
            try {
                logger_1.logger.info('🧩 Starting event indexer worker...');
                await (0, indexer_1.startEventIndexer)();
            }
            catch (error) {
                logger_1.logger.warn('⚠️ Event indexer not started');
            }
            logger_1.logger.info('✅ All connections initialized successfully');
        }
        catch (error) {
            logger_1.logger.error('❌ Failed to initialize connections:', error);
            throw error;
        }
    }
    async start() {
        try {
            await this.initializeConnections();
            this.httpServer.once('error', (err) => {
                const code = err?.code;
                if (code === 'EADDRINUSE') {
                    logger_1.logger.error(`❌ Port ${this.port} is already in use (EADDRINUSE).`);
                    logger_1.logger.error(`   Tip: stop the other process or set PORT to a different value (e.g., PORT=${this.port + 1}).`);
                }
                else if (code === 'EACCES') {
                    logger_1.logger.error(`❌ Permission denied binding to port ${this.port} (EACCES).`);
                    logger_1.logger.error('   Tip: use a port > 1024 or run with appropriate privileges.');
                }
                else {
                    logger_1.logger.error('❌ HTTP server error:', err);
                }
                try {
                    websocket_1.websocketService.shutdown();
                }
                catch { }
                db_1.dbConfig.disconnect().catch(() => undefined);
                process.exit(1);
            });
            this.httpServer.listen(this.port, () => {
                logger_1.logger.info(`🎉 MedLink Backend API server started successfully`);
                logger_1.logger.info(`📍 Server running on port ${this.port}`);
                logger_1.logger.info(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
                logger_1.logger.info(`📊 Health check: http://localhost:${this.port}/health`);
                logger_1.logger.info(`📖 API info: http://localhost:${this.port}/api`);
                logger_1.logger.info(`🔌 WebSocket ready for real-time notifications`);
                logger_1.logger.info(`🏥 MedLink API ready for healthcare data management`);
            });
            this.setupGracefulShutdown();
        }
        catch (error) {
            logger_1.logger.error('❌ Failed to start server:', error);
            process.exit(1);
        }
    }
    setupGracefulShutdown() {
        const shutdown = async (signal) => {
            logger_1.logger.info(`🛑 Received ${signal}, starting graceful shutdown...`);
            try {
                websocket_1.websocketService.shutdown();
                logger_1.logger.info('✅ WebSocket server closed');
                await db_1.dbConfig.disconnect();
                logger_1.logger.info('✅ Database connection closed');
                this.httpServer.close(() => {
                    logger_1.logger.info('✅ HTTP server closed');
                });
                logger_1.logger.info('✅ Graceful shutdown completed');
                process.exit(0);
            }
            catch (error) {
                logger_1.logger.error('❌ Error during shutdown:', error);
                process.exit(1);
            }
        };
        process.on('SIGTERM', () => shutdown('SIGTERM'));
        process.on('SIGINT', () => shutdown('SIGINT'));
        process.on('uncaughtException', (error) => {
            logger_1.logger.error('💥 Uncaught Exception:', error);
            process.exit(1);
        });
        process.on('unhandledRejection', (reason, promise) => {
            logger_1.logger.error('💥 Unhandled Rejection at:', promise, 'reason:', reason);
            process.exit(1);
        });
    }
}
if (require.main === module) {
    const server = new MedLinkServer();
    server.start().catch((error) => {
        logger_1.logger.error('💥 Failed to start MedLink server:', error);
        process.exit(1);
    });
}
exports.default = MedLinkServer;
//# sourceMappingURL=server.js.map