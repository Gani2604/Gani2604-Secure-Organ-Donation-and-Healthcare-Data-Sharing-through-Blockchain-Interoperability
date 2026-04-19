/**
 * Application Constants
 * Central location for all application-wide constants
 */

// Blood Type Enumeration (matching smart contract)
export enum BloodType {
  A_POSITIVE = 0,
  A_NEGATIVE = 1,
  B_POSITIVE = 2,
  B_NEGATIVE = 3,
  AB_POSITIVE = 4,
  AB_NEGATIVE = 5,
  O_POSITIVE = 6,
  O_NEGATIVE = 7
}

// Organ Type Enumeration (matching smart contract)
export enum OrganType {
  HEART = 0,
  LIVER = 1,
  KIDNEY = 2,
  LUNGS = 3,
  PANCREAS = 4
}

// Urgency Level Enumeration (matching smart contract)
export enum UrgencyLevel {
  LOW = 0,
  MEDIUM = 1,
  HIGH = 2,
  CRITICAL = 3
}

// User Roles
export enum UserRole {
  ADMIN = 'admin',
  DOCTOR = 'doctor',
  PATIENT = 'patient'
}

// Donor Status
export enum DonorStatus {
  PENDING = 'pending',
  VERIFIED = 'verified',
  ACTIVE = 'active',
  MATCHED = 'matched',
  REVOKED = 'revoked'
}

// Organ Request Status
export enum RequestStatus {
  PENDING = 'pending',
  MATCHED = 'matched',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

// ZK Proof Types
export enum ZKProofType {
  ELIGIBILITY = 'eligibility',
  COMPATIBILITY = 'compatibility',
  IDENTITY = 'identity'
}

// Blood Type Compatibility Matrix
export const BLOOD_COMPATIBILITY: Record<BloodType, BloodType[]> = {
  [BloodType.O_NEGATIVE]: [
    BloodType.A_POSITIVE, BloodType.A_NEGATIVE,
    BloodType.B_POSITIVE, BloodType.B_NEGATIVE,
    BloodType.AB_POSITIVE, BloodType.AB_NEGATIVE,
    BloodType.O_POSITIVE, BloodType.O_NEGATIVE
  ],
  [BloodType.O_POSITIVE]: [
    BloodType.A_POSITIVE, BloodType.B_POSITIVE,
    BloodType.AB_POSITIVE, BloodType.O_POSITIVE
  ],
  [BloodType.A_NEGATIVE]: [
    BloodType.A_POSITIVE, BloodType.A_NEGATIVE,
    BloodType.AB_POSITIVE, BloodType.AB_NEGATIVE
  ],
  [BloodType.A_POSITIVE]: [
    BloodType.A_POSITIVE, BloodType.AB_POSITIVE
  ],
  [BloodType.B_NEGATIVE]: [
    BloodType.B_POSITIVE, BloodType.B_NEGATIVE,
    BloodType.AB_POSITIVE, BloodType.AB_NEGATIVE
  ],
  [BloodType.B_POSITIVE]: [
    BloodType.B_POSITIVE, BloodType.AB_POSITIVE
  ],
  [BloodType.AB_NEGATIVE]: [
    BloodType.AB_POSITIVE, BloodType.AB_NEGATIVE
  ],
  [BloodType.AB_POSITIVE]: [
    BloodType.AB_POSITIVE
  ]
};

// String representations
export const BLOOD_TYPE_NAMES: Record<BloodType, string> = {
  [BloodType.A_POSITIVE]: 'A+',
  [BloodType.A_NEGATIVE]: 'A-',
  [BloodType.B_POSITIVE]: 'B+',
  [BloodType.B_NEGATIVE]: 'B-',
  [BloodType.AB_POSITIVE]: 'AB+',
  [BloodType.AB_NEGATIVE]: 'AB-',
  [BloodType.O_POSITIVE]: 'O+',
  [BloodType.O_NEGATIVE]: 'O-'
};

export const ORGAN_TYPE_NAMES: Record<OrganType, string> = {
  [OrganType.HEART]: 'Heart',
  [OrganType.LIVER]: 'Liver',
  [OrganType.KIDNEY]: 'Kidney',
  [OrganType.LUNGS]: 'Lungs',
  [OrganType.PANCREAS]: 'Pancreas'
};

export const URGENCY_LEVEL_NAMES: Record<UrgencyLevel, string> = {
  [UrgencyLevel.LOW]: 'Low',
  [UrgencyLevel.MEDIUM]: 'Medium',
  [UrgencyLevel.HIGH]: 'High',
  [UrgencyLevel.CRITICAL]: 'Critical'
};

// API Response Messages
export const RESPONSE_MESSAGES = {
  // Success messages
  SUCCESS: {
    USER_REGISTERED: 'User registered successfully',
    LOGIN_SUCCESS: 'Login successful',
    PROFILE_UPDATED: 'Profile updated successfully',
    DONOR_REGISTERED: 'Donor pledge registered successfully',
    DONOR_VERIFIED: 'Donor verified successfully',
    REQUEST_CREATED: 'Organ request created successfully',
    REQUEST_MATCHED: 'Organ request matched successfully',
    EHR_UPLOADED: 'EHR uploaded successfully',
    CONSENT_GRANTED: 'Consent granted successfully',
    CONSENT_REVOKED: 'Consent revoked successfully',
    PROOF_GENERATED: 'ZK proof generated successfully',
    PROOF_VERIFIED: 'ZK proof verified successfully'
  },

  // Error messages
  ERROR: {
    UNAUTHORIZED: 'Unauthorized access',
    FORBIDDEN: 'Insufficient permissions',
    NOT_FOUND: 'Resource not found',
    INVALID_SIGNATURE: 'Invalid wallet signature',
    INVALID_TOKEN: 'Invalid or expired token',
    WALLET_ALREADY_REGISTERED: 'Wallet address already registered',
    DONOR_ALREADY_EXISTS: 'Donor pledge already exists',
    INVALID_BLOOD_TYPE: 'Invalid blood type compatibility',
    BLOCKCHAIN_ERROR: 'Blockchain transaction failed',
    ENCRYPTION_ERROR: 'Data encryption/decryption failed',
    VALIDATION_ERROR: 'Input validation failed',
    DATABASE_ERROR: 'Database operation failed',
    CONSENT_REQUIRED: 'Patient consent required for access',
    INSUFFICIENT_ROLE: 'Insufficient role permissions'
  }
};

// Validation Constants
export const VALIDATION_RULES = {
  PASSWORD: {
    MIN_LENGTH: 8,
    MAX_LENGTH: 128,
    REQUIRE_UPPERCASE: true,
    REQUIRE_LOWERCASE: true,
    REQUIRE_NUMBERS: true,
    REQUIRE_SYMBOLS: true
  },
  
  NAME: {
    MIN_LENGTH: 2,
    MAX_LENGTH: 50,
    PATTERN: /^[a-zA-Z\s]+$/
  },
  
  EMAIL: {
    PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  },
  
  PHONE: {
    PATTERN: /^\+?[\d\s\-\(\)]+$/,
    MIN_LENGTH: 10,
    MAX_LENGTH: 20
  },
  
  WALLET_ADDRESS: {
    PATTERN: /^0x[a-fA-F0-9]{40}$/
  },
  
  AGE: {
    MIN: 18,
    MAX: 80
  }
};

// JWT Configuration
export const JWT_CONFIG = {
  EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
  ALGORITHM: 'HS256' as const,
  ISSUER: 'medlink-api',
  AUDIENCE: 'medlink-client'
};

// Rate Limiting
export const RATE_LIMIT_CONFIG = {
  WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
  // Default raised to better match typical SPA usage (navigation + polling).
  // Can still be tightened via RATE_LIMIT_MAX_REQUESTS in production.
  MAX_REQUESTS: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '1000'),
  SKIP_SUCCESS_REQUESTS: false,
  SKIP_FAILED_REQUESTS: false
};

// Pagination
export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100
};

// FHIR R4 Resource Types
export const FHIR_RESOURCES = {
  PATIENT: 'Patient',
  OBSERVATION: 'Observation',
  DIAGNOSTIC_REPORT: 'DiagnosticReport',
  CONDITION: 'Condition',
  PROCEDURE: 'Procedure',
  MEDICATION_REQUEST: 'MedicationRequest'
};

// Encryption Configuration
export const ENCRYPTION_CONFIG = {
  ALGORITHM: 'aes-256-gcm' as const,
  KEY_LENGTH: 32,
  IV_LENGTH: 16,
  TAG_LENGTH: 16
};

// IPFS Configuration
export const IPFS_CONFIG = {
  GATEWAY_URL: 'https://ipfs.io/ipfs/',
  PIN_DURATION: 365 * 24 * 60 * 60 // 1 year in seconds
};

// ZK Proof Configuration
export const ZK_PROOF_CONFIG = {
  PROOF_EXPIRY_HOURS: 24,
  MIN_AGE_FOR_DONATION: 18,
  MAX_AGE_FOR_DONATION: 65
};

// Smart Contract Event Names
export const CONTRACT_EVENTS = {
  DONOR_REGISTERED: 'DonorRegistered',
  DONOR_VERIFIED: 'DonorVerified',
  DONOR_ACTIVATED: 'DonorActivated',
  DONOR_REVOKED: 'DonorRevoked',
  ORGAN_REQUEST_CREATED: 'OrganRequestCreated',
  ORGAN_MATCHED: 'OrganMatched',
  EHR_UPLOADED: 'EHRUploaded',
  CONSENT_GRANTED: 'ConsentGranted',
  CONSENT_REVOKED: 'ConsentRevoked'
};