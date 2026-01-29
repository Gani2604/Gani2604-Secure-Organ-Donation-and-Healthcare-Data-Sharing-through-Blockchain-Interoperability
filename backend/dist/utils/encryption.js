"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DataUtils = exports.EncryptionService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const constants_1 = require("../config/constants");
const logger_1 = require("./logger");
class EncryptionService {
    static generateKey() {
        return crypto_1.default.randomBytes(this.keyLength).toString('hex');
    }
    static generateIV() {
        return crypto_1.default.randomBytes(this.ivLength);
    }
    static encrypt(data, key) {
        try {
            const encryptionKey = key || process.env.ENCRYPTION_KEY;
            if (!encryptionKey) {
                throw new Error('No encryption key provided');
            }
            const keyBuffer = Buffer.from(encryptionKey, 'hex');
            const iv = this.generateIV();
            const cipher = crypto_1.default.createCipher(this.algorithm, keyBuffer);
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
        }
        catch (error) {
            logger_1.logger.error('Encryption error:', error);
            throw new Error('Failed to encrypt data');
        }
    }
    static decrypt(encryptedData, key, returnAsObject = false) {
        try {
            const decryptionKey = key || process.env.ENCRYPTION_KEY;
            if (!decryptionKey) {
                throw new Error('No decryption key provided');
            }
            const keyBuffer = Buffer.from(decryptionKey, 'hex');
            const iv = Buffer.from(encryptedData.iv, 'hex');
            const tag = Buffer.from(encryptedData.tag, 'hex');
            const decipher = crypto_1.default.createDecipher(this.algorithm, keyBuffer);
            decipher.setAuthTag(tag);
            decipher.setAAD(Buffer.from('medlink-aad', 'utf8'));
            let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
            decrypted += decipher.final('utf8');
            return returnAsObject ? JSON.parse(decrypted) : decrypted;
        }
        catch (error) {
            logger_1.logger.error('Decryption error:', error);
            throw new Error('Failed to decrypt data');
        }
    }
    static hash(data) {
        const content = typeof data === 'string' ? data : JSON.stringify(data);
        return crypto_1.default.createHash('sha256').update(content).digest('hex');
    }
    static sign(data, secret) {
        const content = typeof data === 'string' ? data : JSON.stringify(data);
        return crypto_1.default.createHmac('sha256', secret).update(content).digest('hex');
    }
    static verify(data, signature, secret) {
        try {
            const expectedSignature = this.sign(data, secret);
            return crypto_1.default.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expectedSignature, 'hex'));
        }
        catch (error) {
            logger_1.logger.error('Signature verification error:', error);
            return false;
        }
    }
    static generateToken(length = 32) {
        return crypto_1.default.randomBytes(length).toString('hex');
    }
    static encryptMedicalData(medicalData, patientAddress) {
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
        }
        catch (error) {
            logger_1.logger.error('Medical data encryption error:', error);
            throw new Error('Failed to encrypt medical data');
        }
    }
    static decryptMedicalData(encryptedRecord, key) {
        try {
            const decrypted = this.decrypt(encryptedRecord, key, true);
            const expectedHash = this.hash(decrypted);
            if (expectedHash !== encryptedRecord.dataHash) {
                throw new Error('Data integrity check failed');
            }
            const { metadata, ...medicalData } = decrypted;
            return medicalData;
        }
        catch (error) {
            logger_1.logger.error('Medical data decryption error:', error);
            throw new Error('Failed to decrypt medical data');
        }
    }
}
exports.EncryptionService = EncryptionService;
EncryptionService.algorithm = constants_1.ENCRYPTION_CONFIG.ALGORITHM;
EncryptionService.keyLength = constants_1.ENCRYPTION_CONFIG.KEY_LENGTH;
EncryptionService.ivLength = constants_1.ENCRYPTION_CONFIG.IV_LENGTH;
EncryptionService.tagLength = constants_1.ENCRYPTION_CONFIG.TAG_LENGTH;
class DataUtils {
    static isValidWalletAddress(address) {
        return /^0x[a-fA-F0-9]{40}$/.test(address);
    }
    static isValidTxHash(hash) {
        return /^0x[a-fA-F0-9]{64}$/.test(hash);
    }
    static normalizeAddress(address) {
        return address.toLowerCase();
    }
    static generateId() {
        return crypto_1.default.randomBytes(16).toString('hex');
    }
    static safeJsonParse(jsonString, defaultValue) {
        try {
            return JSON.parse(jsonString);
        }
        catch (error) {
            logger_1.logger.warn('JSON parse error:', error);
            return defaultValue;
        }
    }
    static sanitizeString(input) {
        return input.trim().replace(/[<>]/g, '');
    }
    static formatTimestamp(date) {
        return date.toISOString().replace('T', ' ').substring(0, 19);
    }
    static calculateAge(birthDate) {
        const today = new Date();
        const age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            return age - 1;
        }
        return age;
    }
    static generateMedicalRecordId(patientAddress, category) {
        const timestamp = Date.now().toString();
        const hash = crypto_1.default
            .createHash('sha256')
            .update(`${patientAddress}-${category}-${timestamp}`)
            .digest('hex');
        return hash.substring(0, 16);
    }
}
exports.DataUtils = DataUtils;
//# sourceMappingURL=encryption.js.map