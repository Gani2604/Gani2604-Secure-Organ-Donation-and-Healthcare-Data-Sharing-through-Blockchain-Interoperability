// User and Authentication Types
export interface User {
  id: string
  walletAddress: string
  email?: string
  name?: string
  role: UserRole
  isVerified: boolean
  createdAt: string
  lastLoginAt?: string
  profileMetadata?: {
    avatar?: string
    bio?: string
    specialization?: string
    licenseNumber?: string
  }
}

export enum UserRole {
  PATIENT = 'PATIENT',
  DOCTOR = 'DOCTOR', 
  ADMIN = 'ADMIN'
}

// Blockchain Types
export enum BloodType {
  A_POS = 'A_POS',
  A_NEG = 'A_NEG', 
  B_POS = 'B_POS',
  B_NEG = 'B_NEG',
  AB_POS = 'AB_POS',
  AB_NEG = 'AB_NEG',
  O_POS = 'O_POS',
  O_NEG = 'O_NEG'
}

export enum OrganType {
  HEART = 'HEART',
  KIDNEY = 'KIDNEY',
  LIVER = 'LIVER',
  LUNG = 'LUNG',
  PANCREAS = 'PANCREAS',
  INTESTINE = 'INTESTINE',
  CORNEA = 'CORNEA',
  TISSUE = 'TISSUE',
  BONE_MARROW = 'BONE_MARROW'
}

export enum DonorStatus {
  PENDING = 'PENDING',
  VERIFIED = 'VERIFIED', 
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  REVOKED = 'REVOKED'
}

export enum RequestStatus {
  PENDING = 'PENDING',
  MATCHED = 'MATCHED',
  APPROVED = 'APPROVED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED'
}

// Donor Types
export interface Donor {
  id: string
  donorId: number
  walletAddress: string
  name: string
  age: number
  bloodType: BloodType
  organs: OrganType[]
  medicalHistory: string
  status: DonorStatus
  verifiedBy?: string
  verificationDate?: string
  verificationNotes?: string // Rejection reason or verification notes
  createdAt: string
  isActive: boolean
}

// Organ Request Types
export interface OrganRequest {
  id: number
  requestId: string
  patientAddress: string
  organType: OrganType
  urgencyLevel: number
  bloodType: BloodType
  medicalNotes: string
  status: RequestStatus
  matchedDonorId?: number
  createdAt: string
  updatedAt: string
}

// EHR Types
export interface EHRRecord {
  id: string
  recordId: string
  patientAddress: string
  doctorAddress: string
  recordHash: string
  encryptedData: string
  recordType: string
  isActive: boolean
  createdAt: string
  accessLog: EHRAccessLog[]
}

export interface EHRAccessLog {
  id: string
  recordId: string
  accessorAddress: string
  accessorRole: UserRole
  accessTime: string
  ipAddress?: string
}

// Consent Types
export interface ConsentRecord {
  id: string
  patientAddress: string
  doctorAddress: string
  isGranted: boolean
  grantedAt: string
  revokedAt?: string
  purpose: string
}

// ZK Proof Types
export interface ZKProof {
  id: string
  proofType: 'ELIGIBILITY' | 'COMPATIBILITY' | 'MEDICAL_HISTORY'
  proverAddress: string
  verifierAddress?: string
  proofData: string
  publicSignals: string[]
  isVerified: boolean
  createdAt: string
  expiresAt: string
}

// Transaction Types
export interface Transaction {
  hash: string
  status: 'PENDING' | 'SUCCESS' | 'FAILED'
  type: string
  timestamp: string
  gasUsed?: string
  gasPrice?: string
  blockNumber?: number
}

// Wallet Types
export interface WalletState {
  address: string | null
  provider: any
  signer: any
  chainId: number | null
  isConnected: boolean
  isConnecting: boolean
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface PaginatedResponse<T> {
  success: boolean
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

// Statistics Types
export interface SystemStats {
  totalUsers: number
  totalDonors: number
  verifiedDonors: number
  activeRequests: number
  completedAllocations: number
  ehrRecords: number
  monthlyPledges: Array<{ month: string; count: number }>
  donorsByBloodType: Array<{ bloodType: BloodType; count: number }>
  allocationsByMonth: Array<{ month: string; count: number }>
}

// Form Types
export interface DonorRegistrationForm {
  name: string
  age: number
  bloodType: BloodType
  organs: OrganType[]
  medicalHistory: File | null
  emergencyContact: {
    name: string
    phone: string
    relation: string
  }
}

export interface OrganRequestForm {
  organType: OrganType
  urgencyLevel: number
  medicalNotes: string
  medicalReport: File | null
}

export interface EHRUploadForm {
  recordType: string
  description: string
  file: File | null
  patientAddress?: string // For doctors uploading patient records
}

// Component Props Types
export interface DashboardLayoutProps {
  children: React.ReactNode
  userRole: UserRole
}

export interface ProtectedRouteProps {
  children: React.ReactNode
  requiredRole?: UserRole
}

// Error Types
export interface ErrorBoundaryState {
  hasError: boolean
  error?: Error
}

// Notification Types
export interface NotificationState {
  id: string
  type: 'success' | 'error' | 'info' | 'warning'
  title: string
  message: string
  timestamp: string
  isRead: boolean
}

// Contract Types
export interface ContractConfig {
  address: string
  abi: any[]
}

export interface ContractAddresses {
  MedLinkAccessControl: string
  DonorRegistry: string
  EHRRegistry: string
  OrganAllocation: string
}

// Environment Types
export interface EnvConfig {
  API_BASE_URL: string
  BLOCKCHAIN_NETWORK: string
  CONTRACT_ADDRESSES: ContractAddresses
  IPFS_GATEWAY: string
}