import crypto from 'crypto';
import { ENCRYPTION_CONFIG } from '../config/constants';
import { logger } from './logger';

/**
 * Encryption utility class for AES-256-GCM encryption
 */
export class EncryptionService {
  private static readonly algorithm = ENCRYPTION_CONFIG.ALGORITHM;
  private static readonly keyLength = ENCRYPTION_CONFIG.KEY_LENGTH;
  private static readonly ivLength = ENCRYPTION_CONFIG.IV_LENGTH;
  private static readonly tagLength = ENCRYPTION_CONFIG.TAG_LENGTH;

  /**
   * Generate a random encryption key
   */
  static generateKey(): string {
    return crypto.randomBytes(this.keyLength).toString('hex');
  }

  /**
   * Generate a random initialization vector
   */
  static generateIV(): Buffer {
    return crypto.randomBytes(this.ivLength);
  }

  /**
   * Encrypt data using AES-256-GCM
   * @param data - Data to encrypt (string or object)
   * @param key - Encryption key (hex string)
   * @returns Encrypted data object with iv, tag, and encrypted content
   */
  static encrypt(data: string | object, key?: string): EncryptedData {
    try {
      const encryptionKey = key || process.env.ENCRYPTION_KEY;
      if (!encryptionKey) {
        throw new Error('No encryption key provided');
      }

      const keyBuffer = Buffer.from(encryptionKey, 'hex');
      const iv = this.generateIV();
      const cipher = crypto.createCipher(this.algorithm, keyBuffer);
      cipher.setAAD(Buffer.from('medlink-aad', 'utf8'));

      const plaintext = typeof data === 'string' ? data : JSON.stringify(data);
      
      let encrypted = cipher.update(plaintext, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      const tag = cipher.getAuthTag();

      return {
        iv: iv.toString('hex'),
        tag: tag.toString('hex'),
        encrypted,
        algorithm: this.algorithm
      };
    } catch (error) {
      logger.error('Encryption error:', error);
      throw new Error('Failed to encrypt data');
    }
  }

  /**
   * Decrypt data using AES-256-GCM
   * @param encryptedData - Encrypted data object
   * @param key - Decryption key (hex string)
   * @param returnAsObject - Whether to parse result as JSON object
   * @returns Decrypted data
   */
  static decrypt(
    encryptedData: EncryptedData, 
    key?: string, 
    returnAsObject: boolean = false
  ): string | object {
    try {
      const decryptionKey = key || process.env.ENCRYPTION_KEY;
      if (!decryptionKey) {
        throw new Error('No decryption key provided');
      }

      const keyBuffer = Buffer.from(decryptionKey, 'hex');
      const iv = Buffer.from(encryptedData.iv, 'hex');
      const tag = Buffer.from(encryptedData.tag, 'hex');
      
      const decipher = crypto.createDecipher(this.algorithm, keyBuffer);
      decipher.setAuthTag(tag);
      decipher.setAAD(Buffer.from('medlink-aad', 'utf8'));

      let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return returnAsObject ? JSON.parse(decrypted) : decrypted;
    } catch (error) {
      logger.error('Decryption error:', error);
      throw new Error('Failed to decrypt data');
    }
  }

  /**
   * Generate SHA256 hash of data
   * @param data - Data to hash
   * @returns SHA256 hash as hex string
   */
  static hash(data: string | object): string {
    const content = typeof data === 'string' ? data : JSON.stringify(data);
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  /**
   * Generate HMAC signature
   * @param data - Data to sign
   * @param secret - Secret key
   * @returns HMAC signature as hex string
   */
  static sign(data: string | object, secret: string): string {
    const content = typeof data === 'string' ? data : JSON.stringify(data);
    return crypto.createHmac('sha256', secret).update(content).digest('hex');
  }

  /**
   * Verify HMAC signature
   * @param data - Original data
   * @param signature - Signature to verify
   * @param secret - Secret key
   * @returns True if signature is valid
   */
  static verify(data: string | object, signature: string, secret: string): boolean {
    try {
      const expectedSignature = this.sign(data, secret);
      return crypto.timingSafeEqual(
        Buffer.from(signature, 'hex'),
        Buffer.from(expectedSignature, 'hex')
      );
    } catch (error) {
      logger.error('Signature verification error:', error);
      return false;
    }
  }

  /**
   * Generate secure random token
   * @param length - Token length in bytes (default 32)
   * @returns Random token as hex string
   */
  static generateToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Encrypt patient medical data with additional metadata
   * @param medicalData - Medical data object
   * @param patientAddress - Patient wallet address
   * @returns Encrypted medical record
   */
  static encryptMedicalData(
    medicalData: MedicalData, 
    patientAddress: string
  ): EncryptedMedicalRecord {
    try {
      const timestamp = new Date().toISOString();
      const metadata = {
        patientAddress: patientAddress.toLowerCase(),
        timestamp,
        version: '1.0'
      };

      const dataWithMetadata = {
        ...medicalData,
        metadata
      };

      const encrypted = this.encrypt(dataWithMetadata);
      const dataHash = this.hash(dataWithMetadata);

      return {
        ...encrypted,
        dataHash,
        patientAddress: patientAddress.toLowerCase(),
        timestamp
      };
    } catch (error) {
      logger.error('Medical data encryption error:', error);
      throw new Error('Failed to encrypt medical data');
    }
  }

  /**
   * Decrypt patient medical data
   * @param encryptedRecord - Encrypted medical record
   * @param key - Decryption key
   * @returns Decrypted medical data
   */
  static decryptMedicalData(
    encryptedRecord: EncryptedMedicalRecord,
    key?: string
  ): MedicalData {
    try {
      const decrypted = this.decrypt(encryptedRecord, key, true) as any;
      
      // Verify data integrity
      const expectedHash = this.hash(decrypted);
      if (expectedHash !== encryptedRecord.dataHash) {
        throw new Error('Data integrity check failed');
      }

      // Remove metadata before returning
      const { metadata, ...medicalData } = decrypted;
      return medicalData;
    } catch (error) {
      logger.error('Medical data decryption error:', error);
      throw new Error('Failed to decrypt medical data');
    }
  }
}

/**
 * Encrypted data interface
 */
export interface EncryptedData {
  iv: string;
  tag: string;
  encrypted: string;
  algorithm: string;
}

/**
 * Medical data interface
 */
export interface MedicalData {
  diagnosis?: string;
  symptoms?: string[];
  medications?: Array<{
    name: string;
    dosage: string;
    frequency: string;
  }>;
  allergies?: string[];
  vitalSigns?: {
    bloodPressure?: string;
    heartRate?: number;
    temperature?: number;
    weight?: number;
    height?: number;
  };
  labResults?: Array<{
    test: string;
    value: string;
    unit: string;
    normalRange: string;
    date: string;
  }>;
  procedures?: Array<{
    name: string;
    date: string;
    notes: string;
  }>;
  notes?: string;
  [key: string]: any;
}

/**
 * Encrypted medical record interface
 */
export interface EncryptedMedicalRecord extends EncryptedData {
  dataHash: string;
  patientAddress: string;
  timestamp: string;
}

/**
 * Utility functions for data validation and formatting
 */
export class DataUtils {
  /**
   * Validate wallet address format
   */
  static isValidWalletAddress(address: string): boolean {
    return /^0x[a-fA-F0-9]{40}$/.test(address);
  }

  /**
   * Validate transaction hash format
   */
  static isValidTxHash(hash: string): boolean {
    return /^0x[a-fA-F0-9]{64}$/.test(hash);
  }

  /**
   * Normalize wallet address to lowercase
   */
  static normalizeAddress(address: string): string {
    return address.toLowerCase();
  }

  /**
   * Generate unique identifier
   */
  static generateId(): string {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Safe JSON parse with error handling
   */
  static safeJsonParse<T>(jsonString: string, defaultValue: T): T {
    try {
      return JSON.parse(jsonString);
    } catch (error) {
      logger.warn('JSON parse error:', error);
      return defaultValue;
    }
  }

  /**
   * Sanitize string for database storage
   */
  static sanitizeString(input: string): string {
    return input.trim().replace(/[<>]/g, '');
  }

  /**
   * Format timestamp for display
   */
  static formatTimestamp(date: Date): string {
    return date.toISOString().replace('T', ' ').substring(0, 19);
  }

  /**
   * Calculate age from birth date
   */
  static calculateAge(birthDate: Date): number {
    const today = new Date();
    const age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      return age - 1;
    }
    return age;
  }

  /**
   * Generate medical record ID
   */
  static generateMedicalRecordId(patientAddress: string, category: string): string {
    const timestamp = Date.now().toString();
    const hash = crypto
      .createHash('sha256')
      .update(`${patientAddress}-${category}-${timestamp}`)
      .digest('hex');
    return hash.substring(0, 16);
  }
}