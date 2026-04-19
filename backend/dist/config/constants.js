"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONTRACT_EVENTS = exports.ZK_PROOF_CONFIG = exports.IPFS_CONFIG = exports.ENCRYPTION_CONFIG = exports.FHIR_RESOURCES = exports.PAGINATION = exports.RATE_LIMIT_CONFIG = exports.JWT_CONFIG = exports.VALIDATION_RULES = exports.RESPONSE_MESSAGES = exports.URGENCY_LEVEL_NAMES = exports.ORGAN_TYPE_NAMES = exports.BLOOD_TYPE_NAMES = exports.BLOOD_COMPATIBILITY = exports.ZKProofType = exports.RequestStatus = exports.DonorStatus = exports.UserRole = exports.UrgencyLevel = exports.OrganType = exports.BloodType = void 0;
var BloodType;
(function (BloodType) {
    BloodType[BloodType["A_POSITIVE"] = 0] = "A_POSITIVE";
    BloodType[BloodType["A_NEGATIVE"] = 1] = "A_NEGATIVE";
    BloodType[BloodType["B_POSITIVE"] = 2] = "B_POSITIVE";
    BloodType[BloodType["B_NEGATIVE"] = 3] = "B_NEGATIVE";
    BloodType[BloodType["AB_POSITIVE"] = 4] = "AB_POSITIVE";
    BloodType[BloodType["AB_NEGATIVE"] = 5] = "AB_NEGATIVE";
    BloodType[BloodType["O_POSITIVE"] = 6] = "O_POSITIVE";
    BloodType[BloodType["O_NEGATIVE"] = 7] = "O_NEGATIVE";
})(BloodType || (exports.BloodType = BloodType = {}));
var OrganType;
(function (OrganType) {
    OrganType[OrganType["HEART"] = 0] = "HEART";
    OrganType[OrganType["LIVER"] = 1] = "LIVER";
    OrganType[OrganType["KIDNEY"] = 2] = "KIDNEY";
    OrganType[OrganType["LUNGS"] = 3] = "LUNGS";
    OrganType[OrganType["PANCREAS"] = 4] = "PANCREAS";
})(OrganType || (exports.OrganType = OrganType = {}));
var UrgencyLevel;
(function (UrgencyLevel) {
    UrgencyLevel[UrgencyLevel["LOW"] = 0] = "LOW";
    UrgencyLevel[UrgencyLevel["MEDIUM"] = 1] = "MEDIUM";
    UrgencyLevel[UrgencyLevel["HIGH"] = 2] = "HIGH";
    UrgencyLevel[UrgencyLevel["CRITICAL"] = 3] = "CRITICAL";
})(UrgencyLevel || (exports.UrgencyLevel = UrgencyLevel = {}));
var UserRole;
(function (UserRole) {
    UserRole["ADMIN"] = "admin";
    UserRole["DOCTOR"] = "doctor";
    UserRole["PATIENT"] = "patient";
})(UserRole || (exports.UserRole = UserRole = {}));
var DonorStatus;
(function (DonorStatus) {
    DonorStatus["PENDING"] = "pending";
    DonorStatus["VERIFIED"] = "verified";
    DonorStatus["ACTIVE"] = "active";
    DonorStatus["MATCHED"] = "matched";
    DonorStatus["REVOKED"] = "revoked";
})(DonorStatus || (exports.DonorStatus = DonorStatus = {}));
var RequestStatus;
(function (RequestStatus) {
    RequestStatus["PENDING"] = "pending";
    RequestStatus["MATCHED"] = "matched";
    RequestStatus["COMPLETED"] = "completed";
    RequestStatus["CANCELLED"] = "cancelled";
})(RequestStatus || (exports.RequestStatus = RequestStatus = {}));
var ZKProofType;
(function (ZKProofType) {
    ZKProofType["ELIGIBILITY"] = "eligibility";
    ZKProofType["COMPATIBILITY"] = "compatibility";
    ZKProofType["IDENTITY"] = "identity";
})(ZKProofType || (exports.ZKProofType = ZKProofType = {}));
exports.BLOOD_COMPATIBILITY = {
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
exports.BLOOD_TYPE_NAMES = {
    [BloodType.A_POSITIVE]: 'A+',
    [BloodType.A_NEGATIVE]: 'A-',
    [BloodType.B_POSITIVE]: 'B+',
    [BloodType.B_NEGATIVE]: 'B-',
    [BloodType.AB_POSITIVE]: 'AB+',
    [BloodType.AB_NEGATIVE]: 'AB-',
    [BloodType.O_POSITIVE]: 'O+',
    [BloodType.O_NEGATIVE]: 'O-'
};
exports.ORGAN_TYPE_NAMES = {
    [OrganType.HEART]: 'Heart',
    [OrganType.LIVER]: 'Liver',
    [OrganType.KIDNEY]: 'Kidney',
    [OrganType.LUNGS]: 'Lungs',
    [OrganType.PANCREAS]: 'Pancreas'
};
exports.URGENCY_LEVEL_NAMES = {
    [UrgencyLevel.LOW]: 'Low',
    [UrgencyLevel.MEDIUM]: 'Medium',
    [UrgencyLevel.HIGH]: 'High',
    [UrgencyLevel.CRITICAL]: 'Critical'
};
exports.RESPONSE_MESSAGES = {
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
exports.VALIDATION_RULES = {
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
exports.JWT_CONFIG = {
    EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
    ALGORITHM: 'HS256',
    ISSUER: 'medlink-api',
    AUDIENCE: 'medlink-client'
};
exports.RATE_LIMIT_CONFIG = {
    WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
    MAX_REQUESTS: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '1000'),
    SKIP_SUCCESS_REQUESTS: false,
    SKIP_FAILED_REQUESTS: false
};
exports.PAGINATION = {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 20,
    MAX_LIMIT: 100
};
exports.FHIR_RESOURCES = {
    PATIENT: 'Patient',
    OBSERVATION: 'Observation',
    DIAGNOSTIC_REPORT: 'DiagnosticReport',
    CONDITION: 'Condition',
    PROCEDURE: 'Procedure',
    MEDICATION_REQUEST: 'MedicationRequest'
};
exports.ENCRYPTION_CONFIG = {
    ALGORITHM: 'aes-256-gcm',
    KEY_LENGTH: 32,
    IV_LENGTH: 16,
    TAG_LENGTH: 16
};
exports.IPFS_CONFIG = {
    GATEWAY_URL: 'https://ipfs.io/ipfs/',
    PIN_DURATION: 365 * 24 * 60 * 60
};
exports.ZK_PROOF_CONFIG = {
    PROOF_EXPIRY_HOURS: 24,
    MIN_AGE_FOR_DONATION: 18,
    MAX_AGE_FOR_DONATION: 65
};
exports.CONTRACT_EVENTS = {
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
//# sourceMappingURL=constants.js.map