export declare class EncryptionService {
    private static readonly algorithm;
    private static readonly keyLength;
    private static readonly ivLength;
    private static readonly tagLength;
    static generateKey(): string;
    static generateIV(): Buffer;
    static encrypt(data: string | object, key?: string): EncryptedData;
    static decrypt(encryptedData: EncryptedData, key?: string, returnAsObject?: boolean): string | object;
    static hash(data: string | object): string;
    static sign(data: string | object, secret: string): string;
    static verify(data: string | object, signature: string, secret: string): boolean;
    static generateToken(length?: number): string;
    static encryptMedicalData(medicalData: MedicalData, patientAddress: string): EncryptedMedicalRecord;
    static decryptMedicalData(encryptedRecord: EncryptedMedicalRecord, key?: string): MedicalData;
}
export interface EncryptedData {
    iv: string;
    tag: string;
    encrypted: string;
    algorithm: string;
}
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
export interface EncryptedMedicalRecord extends EncryptedData {
    dataHash: string;
    patientAddress: string;
    timestamp: string;
}
export declare class DataUtils {
    static isValidWalletAddress(address: string): boolean;
    static isValidTxHash(hash: string): boolean;
    static normalizeAddress(address: string): string;
    static generateId(): string;
    static safeJsonParse<T>(jsonString: string, defaultValue: T): T;
    static sanitizeString(input: string): string;
    static formatTimestamp(date: Date): string;
    static calculateAge(birthDate: Date): number;
    static generateMedicalRecordId(patientAddress: string, category: string): string;
}
//# sourceMappingURL=encryption.d.ts.map