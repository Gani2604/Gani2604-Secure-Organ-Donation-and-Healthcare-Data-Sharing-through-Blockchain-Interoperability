export declare enum BloodType {
    A_POSITIVE = 0,
    A_NEGATIVE = 1,
    B_POSITIVE = 2,
    B_NEGATIVE = 3,
    AB_POSITIVE = 4,
    AB_NEGATIVE = 5,
    O_POSITIVE = 6,
    O_NEGATIVE = 7
}
export declare enum OrganType {
    HEART = 0,
    LIVER = 1,
    KIDNEY = 2,
    LUNGS = 3,
    PANCREAS = 4
}
export declare enum UrgencyLevel {
    LOW = 0,
    MEDIUM = 1,
    HIGH = 2,
    CRITICAL = 3
}
export declare enum UserRole {
    ADMIN = "admin",
    DOCTOR = "doctor",
    PATIENT = "patient"
}
export declare enum DonorStatus {
    PENDING = "pending",
    VERIFIED = "verified",
    ACTIVE = "active",
    MATCHED = "matched",
    REVOKED = "revoked"
}
export declare enum RequestStatus {
    PENDING = "pending",
    MATCHED = "matched",
    COMPLETED = "completed",
    CANCELLED = "cancelled"
}
export declare enum ZKProofType {
    ELIGIBILITY = "eligibility",
    COMPATIBILITY = "compatibility",
    IDENTITY = "identity"
}
export declare const BLOOD_COMPATIBILITY: Record<BloodType, BloodType[]>;
export declare const BLOOD_TYPE_NAMES: Record<BloodType, string>;
export declare const ORGAN_TYPE_NAMES: Record<OrganType, string>;
export declare const URGENCY_LEVEL_NAMES: Record<UrgencyLevel, string>;
export declare const RESPONSE_MESSAGES: {
    SUCCESS: {
        USER_REGISTERED: string;
        LOGIN_SUCCESS: string;
        PROFILE_UPDATED: string;
        DONOR_REGISTERED: string;
        DONOR_VERIFIED: string;
        REQUEST_CREATED: string;
        REQUEST_MATCHED: string;
        EHR_UPLOADED: string;
        CONSENT_GRANTED: string;
        CONSENT_REVOKED: string;
        PROOF_GENERATED: string;
        PROOF_VERIFIED: string;
    };
    ERROR: {
        UNAUTHORIZED: string;
        FORBIDDEN: string;
        NOT_FOUND: string;
        INVALID_SIGNATURE: string;
        INVALID_TOKEN: string;
        WALLET_ALREADY_REGISTERED: string;
        DONOR_ALREADY_EXISTS: string;
        INVALID_BLOOD_TYPE: string;
        BLOCKCHAIN_ERROR: string;
        ENCRYPTION_ERROR: string;
        VALIDATION_ERROR: string;
        DATABASE_ERROR: string;
        CONSENT_REQUIRED: string;
        INSUFFICIENT_ROLE: string;
    };
};
export declare const VALIDATION_RULES: {
    PASSWORD: {
        MIN_LENGTH: number;
        MAX_LENGTH: number;
        REQUIRE_UPPERCASE: boolean;
        REQUIRE_LOWERCASE: boolean;
        REQUIRE_NUMBERS: boolean;
        REQUIRE_SYMBOLS: boolean;
    };
    NAME: {
        MIN_LENGTH: number;
        MAX_LENGTH: number;
        PATTERN: RegExp;
    };
    EMAIL: {
        PATTERN: RegExp;
    };
    PHONE: {
        PATTERN: RegExp;
        MIN_LENGTH: number;
        MAX_LENGTH: number;
    };
    WALLET_ADDRESS: {
        PATTERN: RegExp;
    };
    AGE: {
        MIN: number;
        MAX: number;
    };
};
export declare const JWT_CONFIG: {
    EXPIRES_IN: string;
    ALGORITHM: "HS256";
    ISSUER: string;
    AUDIENCE: string;
};
export declare const RATE_LIMIT_CONFIG: {
    WINDOW_MS: number;
    MAX_REQUESTS: number;
    SKIP_SUCCESS_REQUESTS: boolean;
    SKIP_FAILED_REQUESTS: boolean;
};
export declare const PAGINATION: {
    DEFAULT_PAGE: number;
    DEFAULT_LIMIT: number;
    MAX_LIMIT: number;
};
export declare const FHIR_RESOURCES: {
    PATIENT: string;
    OBSERVATION: string;
    DIAGNOSTIC_REPORT: string;
    CONDITION: string;
    PROCEDURE: string;
    MEDICATION_REQUEST: string;
};
export declare const ENCRYPTION_CONFIG: {
    ALGORITHM: "aes-256-gcm";
    KEY_LENGTH: number;
    IV_LENGTH: number;
    TAG_LENGTH: number;
};
export declare const IPFS_CONFIG: {
    GATEWAY_URL: string;
    PIN_DURATION: number;
};
export declare const ZK_PROOF_CONFIG: {
    PROOF_EXPIRY_HOURS: number;
    MIN_AGE_FOR_DONATION: number;
    MAX_AGE_FOR_DONATION: number;
};
export declare const CONTRACT_EVENTS: {
    DONOR_REGISTERED: string;
    DONOR_VERIFIED: string;
    DONOR_ACTIVATED: string;
    DONOR_REVOKED: string;
    ORGAN_REQUEST_CREATED: string;
    ORGAN_MATCHED: string;
    EHR_UPLOADED: string;
    CONSENT_GRANTED: string;
    CONSENT_REVOKED: string;
};
//# sourceMappingURL=constants.d.ts.map