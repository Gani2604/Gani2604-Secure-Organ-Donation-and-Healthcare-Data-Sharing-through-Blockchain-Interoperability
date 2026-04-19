// Load environment variables FIRST
import dotenv from 'dotenv';
import path from 'path';

// Always load the backend-local .env, regardless of where the process is launched from.
// - When running via ts-node-dev: __dirname === <repo>/backend/src
// - When running compiled dist:  __dirname === <repo>/backend/dist
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import http from 'http';
import { dbConfig } from './config/db';
import { blockchainConfig } from './config/blockchain';
import { logger, morganFormat } from './utils/logger';
import { BlockchainService } from './utils/blockchain';
import { startEventIndexer } from './workers/indexer';
import { websocketService } from './services/websocket';
import { emailService } from './services/email';

// Import middleware
import {
  securityHeaders,
  corsOptions,
  rateLimiter,
  compressionMiddleware,
  sanitizeData,
  parameterPollutionProtection,
  requestLogger,
  errorHandler,
  notFoundHandler,
  apiVersioning
} from './middleware/security';
import { authenticate } from './middleware/auth';

// Import routes
import authRoutes from './routes/auth';
import donorRoutes from './routes/donors';
import requestRoutes from './routes/requests';
import ehrRoutes from './routes/ehr';
import zkpRoutes from './routes/zkp';
import zkpPatientDoctorRoutes from './routes/zkp-patient-doctor.routes';
import fhirRoutes from './routes/fhir';
import adminRoutes from './routes/admin';
import matchRoutes from './routes/match';
import txRoutes from './routes/tx';
import profileRoutes from './routes/profile';
import notificationRoutes from './routes/notifications';
import patientRoutes from './routes/patient';
import doctorRoutes from './routes/doctor';
import allocationsRoutes from './routes/allocations';
import notesRoutes from './routes/notes';
import interHospitalRoutes from './routes/interHospitalRoutes';
import interHospitalZKPRoutes from './routes/inter-hospital.routes'; // Situation 1
import publicRoutes from './routes/public';

/**
 * MedLink Backend API Server
 * Healthcare Data Management with Blockchain Integration
 */
class MedLinkServer {
  private app: express.Application;
  private httpServer: http.Server;
  private port: number;

  constructor() {
    this.app = express();
    this.httpServer = http.createServer(this.app);
    this.port = parseInt(process.env.PORT || '5000');
    
    this.initializeMiddleware();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  /**
   * Initialize middleware stack
   */
  private initializeMiddleware(): void {
    // API versioning
    this.app.use(apiVersioning);

    // Security headers
    this.app.use(securityHeaders);

    // CORS configuration
    this.app.use(cors(corsOptions));

    // Compression
    this.app.use(compressionMiddleware);

    // HTTP request logging
    this.app.use(morgan(morganFormat));
    this.app.use(requestLogger);

    // Rate limiting
    this.app.use(rateLimiter);

    // Body parsing
    // Note: EHR transfer can include base64 payloads; keep a reasonable limit.
    this.app.use(express.json({ limit: '25mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '25mb' }));

    // Data sanitization
    this.app.use(sanitizeData);
    this.app.use(parameterPollutionProtection);

    // Trust proxy for accurate IP addresses
    this.app.set('trust proxy', 1);
  }

  /**
   * Initialize API routes
   */
  private initializeRoutes(): void {
    // Health check endpoint
    this.app.get('/health', this.healthCheck.bind(this));
    this.app.get('/api/health', this.healthCheck.bind(this));

    // Debug endpoint - shows what token the middleware parsed
    this.app.get('/api/debug/token', authenticate, (req: any, res) => {
      const authHeader = req.headers.authorization || req.headers['x-access-token'] || req.cookies?.token || req.query?.token;
      res.json({
        tokenPreview: authHeader ? String(authHeader).slice(0, 16) + '...' : null,
        user: req.user ? { 
          walletAddress: req.user.walletAddress, 
          role: req.user.role 
        } : null
      });
    });

    // API routes
    this.app.use('/api/auth', authRoutes);
    this.app.use('/api/donors', donorRoutes);
    this.app.use('/api/requests', requestRoutes);
    this.app.use('/api/ehr', ehrRoutes);
    this.app.use('/api/match', matchRoutes);
    this.app.use('/api/tx', txRoutes);
    this.app.use('/api/zkp', zkpRoutes);
    this.app.use('/api/zkp-patient-doctor', zkpPatientDoctorRoutes); // Situation 2
    this.app.use('/api/fhir', fhirRoutes);
    this.app.use('/api/admin', adminRoutes);
    this.app.use('/api/public', publicRoutes);
    this.app.use('/api/profile', profileRoutes);
    this.app.use('/api/notifications', notificationRoutes);
    this.app.use('/api/patient', patientRoutes);
    this.app.use('/api/doctor', doctorRoutes);
    this.app.use('/api/allocations', allocationsRoutes);
    this.app.use('/api/notes', notesRoutes);
    this.app.use('/api/interhospital', interHospitalRoutes);
    this.app.use('/api/inter-hospital', interHospitalZKPRoutes); // Situation 1: Hospital A ↔ Hospital B

    // API documentation endpoint
    this.app.get('/api', this.apiInfo.bind(this));

    // Root endpoint
    this.app.get('/', this.rootEndpoint.bind(this));
  }

  /**
   * Initialize error handling
   */
  private initializeErrorHandling(): void {
    // 404 handler
    this.app.use(notFoundHandler);

    // Global error handler
    this.app.use(errorHandler);
  }

  /**
   * Health check endpoint
   */
  private async healthCheck(req: express.Request, res: express.Response): Promise<void> {
    try {
      // Check database connection
      const dbHealth = await dbConfig.healthCheck();
      
      // Check blockchain connection
      const blockchainHealth = await blockchainConfig.healthCheck();

      // Get system info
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

      // Overall health status
      const isHealthy = dbHealth.status === 'healthy' && blockchainHealth.status === 'healthy';
      
      res.status(isHealthy ? 200 : 503).json(healthStatus);
    } catch (error) {
      logger.error('Health check error:', error);
      res.status(503).json({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: 'Health check failed'
      });
    }
  }

  /**
   * API information endpoint
   */
  private apiInfo(req: express.Request, res: express.Response): void {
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

  /**
   * Root endpoint
   */
  private rootEndpoint(req: express.Request, res: express.Response): void {
    res.json({
      message: 'Welcome to MedLink Backend API',
      version: '1.0.0',
      description: 'Secure Organ Donation and Healthcare Data Sharing through Blockchain Interoperability',
      api: '/api',
      health: '/health',
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Initialize database and blockchain connections
   */
  private async initializeConnections(): Promise<void> {
    try {
      logger.info('🚀 Initializing MedLink Backend API...');

      // Connect to MongoDB
      logger.info('📊 Connecting to MongoDB...');
      await dbConfig.connect();

      // Initialize blockchain configuration (non-blocking)
      logger.info('🔗 Initializing blockchain configuration...');
      await blockchainConfig.initialize();

      // Initialize WebSocket server
      logger.info('🔌 Initializing WebSocket server...');
      websocketService.initialize(this.httpServer);

      // Initialize Email service
      logger.info('📧 Initializing email service...');
      await emailService.initialize();

      // Setup blockchain event listeners (only if blockchain is initialized)
      try {
        logger.info('👂 Setting up blockchain event listeners...');
        await BlockchainService.setupEventListeners();
      } catch (error) {
        logger.warn('⚠️ Blockchain event listeners not available - running in offline mode');
      }

      // Start event indexer worker (non-blocking)
      try {
        logger.info('🧩 Starting event indexer worker...');
        await startEventIndexer();
      } catch (error) {
        logger.warn('⚠️ Event indexer not started');
      }

      logger.info('✅ All connections initialized successfully');
    } catch (error) {
      logger.error('❌ Failed to initialize connections:', error);
      throw error;
    }
  }

  /**
   * Start the server
   */
  public async start(): Promise<void> {
    try {
      // Initialize connections
      await this.initializeConnections();

      // Handle listen errors (e.g., port already in use)
      this.httpServer.once('error', (err: any) => {
        const code = err?.code;
        if (code === 'EADDRINUSE') {
          logger.error(`❌ Port ${this.port} is already in use (EADDRINUSE).`);
          logger.error(`   Tip: stop the other process or set PORT to a different value (e.g., PORT=${this.port + 1}).`);
        } else if (code === 'EACCES') {
          logger.error(`❌ Permission denied binding to port ${this.port} (EACCES).`);
          logger.error('   Tip: use a port > 1024 or run with appropriate privileges.');
        } else {
          logger.error('❌ HTTP server error:', err);
        }

        // Best-effort cleanup before exiting
        try { websocketService.shutdown(); } catch {}
        dbConfig.disconnect().catch(() => undefined);
        process.exit(1);
      });

      // Start HTTP server with WebSocket support
      this.httpServer.listen(this.port, () => {
        logger.info(`🎉 MedLink Backend API server started successfully`);
        logger.info(`📍 Server running on port ${this.port}`);
        logger.info(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
        logger.info(`📊 Health check: http://localhost:${this.port}/health`);
        logger.info(`📖 API info: http://localhost:${this.port}/api`);
        logger.info(`🔌 WebSocket ready for real-time notifications`);
        logger.info(`🏥 MedLink API ready for healthcare data management`);
      });

      // Handle graceful shutdown
      this.setupGracefulShutdown();

    } catch (error) {
      logger.error('❌ Failed to start server:', error);
      process.exit(1);
    }
  }

  /**
   * Setup graceful shutdown handlers
   */
  private setupGracefulShutdown(): void {
    const shutdown = async (signal: string) => {
      logger.info(`🛑 Received ${signal}, starting graceful shutdown...`);
      
      try {
        // Shutdown WebSocket server
        websocketService.shutdown();
        logger.info('✅ WebSocket server closed');
        
        // Close database connection
        await dbConfig.disconnect();
        logger.info('✅ Database connection closed');
        
        // Close HTTP server
        this.httpServer.close(() => {
          logger.info('✅ HTTP server closed');
        });
        
        logger.info('✅ Graceful shutdown completed');
        process.exit(0);
      } catch (error) {
        logger.error('❌ Error during shutdown:', error);
        process.exit(1);
      }
    };

    // Listen for shutdown signals
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
    
    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('💥 Uncaught Exception:', error);
      process.exit(1);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('💥 Unhandled Rejection at:', promise, 'reason:', reason);
      process.exit(1);
    });
  }
}

// Start the server if this file is executed directly
if (require.main === module) {
  const server = new MedLinkServer();
  server.start().catch((error) => {
    logger.error('💥 Failed to start MedLink server:', error);
    process.exit(1);
  });
}

export default MedLinkServer;