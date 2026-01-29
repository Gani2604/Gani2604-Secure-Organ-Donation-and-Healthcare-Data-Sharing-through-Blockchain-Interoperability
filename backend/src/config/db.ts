import mongoose from 'mongoose';
import { logger } from '../utils/logger';

/**
 * MongoDB Database Configuration
 * Handles connection setup, error handling, and connection events
 */
class DatabaseConfig {
  private static instance: DatabaseConfig;
  private isConnected: boolean = false;

  private constructor() {}

  public static getInstance(): DatabaseConfig {
    if (!DatabaseConfig.instance) {
      DatabaseConfig.instance = new DatabaseConfig();
    }
    return DatabaseConfig.instance;
  }

  /**
   * Connect to MongoDB Atlas
   */
  public async connect(): Promise<void> {
    try {
      if (this.isConnected) {
        logger.info('Already connected to MongoDB');
        return;
      }

      const mongoUri = process.env.MONGODB_URI;
      if (!mongoUri) {
        throw new Error('MONGODB_URI is not defined in environment variables');
      }

      // MongoDB connection options
      const options: any = {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        family: 4, // Use IPv4, skip trying IPv6
        retryWrites: true
      };

      await mongoose.connect(mongoUri, options);
      this.isConnected = true;
      
      logger.info('✅ Connected to MongoDB Atlas successfully');
      
      // Connection event listeners
      mongoose.connection.on('error', (error) => {
        logger.error('❌ MongoDB connection error:', error);
        this.isConnected = false;
      });

      mongoose.connection.on('disconnected', () => {
        logger.warn('⚠️ MongoDB disconnected');
        this.isConnected = false;
      });

      mongoose.connection.on('reconnected', () => {
        logger.info('🔄 MongoDB reconnected');
        this.isConnected = true;
      });

    } catch (error) {
      logger.error('❌ Failed to connect to MongoDB:', error);
      throw error;
    }
  }

  /**
   * Disconnect from MongoDB
   */
  public async disconnect(): Promise<void> {
    try {
      if (!this.isConnected) {
        return;
      }

      await mongoose.disconnect();
      this.isConnected = false;
      logger.info('✅ Disconnected from MongoDB successfully');
    } catch (error) {
      logger.error('❌ Error disconnecting from MongoDB:', error);
      throw error;
    }
  }

  /**
   * Get connection status
   */
  public getConnectionStatus(): boolean {
    return this.isConnected;
  }

  /**
   * Health check for MongoDB connection
   */
  public async healthCheck(): Promise<{ status: string; message: string }> {
    try {
      if (!this.isConnected) {
        return { status: 'error', message: 'Database not connected' };
      }

      // Ping the database
      const dbObj = mongoose.connection.db;
      if (!dbObj) {
        return { status: 'error', message: 'Database not initialized' };
      }
      await dbObj.admin().ping();
      const dbname = dbObj.databaseName || 'unknown';
      return { 
        status: 'healthy', 
        message: `Connected to ${dbname}` 
      };
    } catch (error) {
      return { 
        status: 'error', 
        message: `Database health check failed: ${error}` 
      };
    }
  }
}

export const dbConfig = DatabaseConfig.getInstance();