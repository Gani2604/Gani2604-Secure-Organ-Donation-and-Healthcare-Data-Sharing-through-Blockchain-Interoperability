// Type definitions for fixing compilation errors

// Fix for admin.ts - Define RequestStatus if missing
export enum RequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED'
}

// Extend Hospital interface with missing properties
declare module '../models/Hospital' {
  export interface IHospital {
    publicKey?: string;
    privateKey?: string;
  }
}

// Extend DonorPledge interface with missing properties  
declare module '../models/DonorPledge' {
  export interface IDonorPledge {
    donorId?: string | number;
    createdBy?: string;
  }
}

// Extend InterHospitalRequest interface
declare module '../models/InterHospitalRequest' {
  export interface IInterHospitalRequest {
    expiresAt?: Date;
    requestingHospital?: {
      hospitalId: string;
    };
  }
}

// Extend DonorProof with instance methods
declare module '../models/DonorProof' {
  export interface IDonorProof {
    isExpired(): boolean;
    verifyProof(): boolean;
  }
  
  export interface IDonorProofModel {
    findAvailableProofs(filters: any): Promise<any[]>;
  }
}

// Extend MedicalRecordProof
declare module '../models/MedicalRecordProof' {
  export interface IMedicalRecordProof {
    sharedWith?: Array<{
      status?: string;
      acknowledgedAt?: Date;
    }>;
  }
}

export {};
