/**
 * Smart Contract Service for MedLink
 * Handles blockchain interactions for medical data and organ donation
 */

import { ethers } from 'ethers'
import { UserRole } from '@/types'

// Contract ABI for MedLink operations (you'll need to update this with your actual contract ABI)
const MEDLINK_CONTRACT_ABI = [
  // Patient functions
  "function createPatientRecord(string memory name, uint256 age, string memory bloodType) external returns (uint256)",
  "function updatePatientRecord(uint256 patientId, string memory medicalHistory) external",
  "function getPatientRecord(uint256 patientId) external view returns (tuple(string name, uint256 age, string bloodType, string medicalHistory, address patientAddress))",
  
  // Doctor functions
  "function addDiagnosis(uint256 patientId, string memory diagnosis, string memory treatment) external",
  "function getDiagnosis(uint256 patientId) external view returns (tuple(string diagnosis, string treatment, address doctor, uint256 timestamp)[])",
  
  // Organ donation functions
  "function registerOrganDonor(string memory organType, string memory medicalConditions) external returns (uint256)",
  "function requestOrganMatch(string memory organType, string memory urgency) external returns (uint256)",
  "function approveOrganTransfer(uint256 donorId, uint256 recipientId) external",
  
  // Admin functions
  "function authorizeDoctor(address doctorAddress) external",
  "function revokeDoctor(address doctorAddress) external",
  "function isAuthorizedDoctor(address doctorAddress) external view returns (bool)",
  
  // Events
  "event PatientRecordCreated(uint256 indexed patientId, address indexed patient)",
  "event DiagnosisAdded(uint256 indexed patientId, address indexed doctor)",
  "event OrganDonorRegistered(uint256 indexed donorId, address indexed donor)",
  "event OrganMatchRequested(uint256 indexed requestId, address indexed patient)",
  "event OrganTransferApproved(uint256 indexed donorId, uint256 indexed recipientId)",
  "event DoctorAuthorized(address indexed doctor)",
  "event DoctorRevoked(address indexed doctor)"
] as const

// Contract addresses from Truffle deployment
const CONTRACT_ADDRESSES = {
  // Ganache GUI (Network ID: 5777)
  5777: {
    ACCESS_CONTROL: '0x4E6e93afC42c99d5D66Ef6F7154ADDBb4550e46A',
    DONOR_REGISTRY: '0x8714631D599CdCc46Ac95dF6ffff515981E9C912',
    ORGAN_ALLOCATION: '0x22fd64A029041a13092d0dc364dF6a8A7d6598d7',
    EHR_REGISTRY: '0x7F7943fE71e44ebB2234088151A1939fd20C1223'
  },
  // Ganache CLI (Network ID: 1337)  
  1337: {
    ACCESS_CONTROL: '0x4E6e93afC42c99d5D66Ef6F7154ADDBb4550e46A',
    DONOR_REGISTRY: '0x8714631D599CdCc46Ac95dF6ffff515981E9C912', 
    ORGAN_ALLOCATION: '0x22fd64A029041a13092d0dc364dF6a8A7d6598d7',
    EHR_REGISTRY: '0x7F7943fE71e44ebB2234088151A1939fd20C1223'
  }
} as const

export interface PatientRecord {
  id: number
  name: string
  age: number
  bloodType: string
  medicalHistory: string
  patientAddress: string
}

export interface Diagnosis {
  diagnosis: string
  treatment: string
  doctor: string
  timestamp: number
}

export interface OrganDonation {
  id: number
  donorAddress: string
  organType: string
  medicalConditions: string
  timestamp: number
}

export interface OrganRequest {
  id: number
  patientAddress: string
  organType: string
  urgency: string
  timestamp: number
}

export class MedLinkContract {
  private provider: ethers.providers.Web3Provider | null = null
  private signer: ethers.Signer | null = null
  private contract: ethers.Contract | null = null
  private chainId: number | null = null

  constructor() {}

  /**
   * Initialize contract with wallet provider
   */
  async initialize(provider: ethers.providers.Web3Provider, signer: ethers.Signer, chainId: number) {
    this.provider = provider
    this.signer = signer
    this.chainId = chainId

    const contractAddress = CONTRACT_ADDRESSES[chainId as keyof typeof CONTRACT_ADDRESSES]
    if (!contractAddress) {
      throw new Error(`Contract not deployed on network ${chainId}`)
    }

    this.contract = new ethers.Contract(contractAddress, MEDLINK_CONTRACT_ABI, signer)
    console.log(`[MedLinkContract] Initialized on network ${chainId} at ${contractAddress}`)
  }

  /**
   * Check if contract is initialized
   */
  private ensureInitialized() {
    if (!this.contract || !this.signer) {
      throw new Error('Contract not initialized. Call initialize() first.')
    }
  }

  // ==========================================================================
  // PATIENT FUNCTIONS
  // ==========================================================================

  /**
   * Create a new patient record (Patient role)
   */
  async createPatientRecord(name: string, age: number, bloodType: string): Promise<{ txHash: string; patientId: number }> {
    this.ensureInitialized()
    
    console.log('[MedLinkContract] Creating patient record:', { name, age, bloodType })
    
    const tx = await this.contract!.createPatientRecord(name, age, bloodType)
    console.log('[MedLinkContract] Transaction sent:', tx.hash)
    
    const receipt = await tx.wait()
    console.log('[MedLinkContract] Transaction confirmed:', receipt.transactionHash)
    
    // Extract patient ID from event logs
    const event = receipt.events?.find((e: any) => e.event === 'PatientRecordCreated')
    const patientId = event ? event.args?.patientId.toNumber() : 0
    
    return {
      txHash: receipt.transactionHash,
      patientId
    }
  }

  /**
   * Update patient medical history (Patient role)
   */
  async updatePatientRecord(patientId: number, medicalHistory: string): Promise<string> {
    this.ensureInitialized()
    
    console.log('[MedLinkContract] Updating patient record:', { patientId, medicalHistory })
    
    const tx = await this.contract!.updatePatientRecord(patientId, medicalHistory)
    const receipt = await tx.wait()
    
    console.log('[MedLinkContract] Patient record updated:', receipt.transactionHash)
    return receipt.transactionHash
  }

  /**
   * Get patient record (All roles)
   */
  async getPatientRecord(patientId: number): Promise<PatientRecord> {
    this.ensureInitialized()
    
    const result = await this.contract!.getPatientRecord(patientId)
    
    return {
      id: patientId,
      name: result.name,
      age: result.age.toNumber(),
      bloodType: result.bloodType,
      medicalHistory: result.medicalHistory,
      patientAddress: result.patientAddress
    }
  }

  // ==========================================================================
  // DOCTOR FUNCTIONS  
  // ==========================================================================

  /**
   * Add diagnosis for patient (Doctor role)
   */
  async addDiagnosis(patientId: number, diagnosis: string, treatment: string): Promise<string> {
    this.ensureInitialized()
    
    console.log('[MedLinkContract] Adding diagnosis:', { patientId, diagnosis, treatment })
    
    const tx = await this.contract!.addDiagnosis(patientId, diagnosis, treatment)
    const receipt = await tx.wait()
    
    console.log('[MedLinkContract] Diagnosis added:', receipt.transactionHash)
    return receipt.transactionHash
  }

  /**
   * Get all diagnoses for patient (Doctor/Patient roles)
   */
  async getDiagnoses(patientId: number): Promise<Diagnosis[]> {
    this.ensureInitialized()
    
    const results = await this.contract!.getDiagnosis(patientId)
    
    return results.map((result: any) => ({
      diagnosis: result.diagnosis,
      treatment: result.treatment,
      doctor: result.doctor,
      timestamp: result.timestamp.toNumber()
    }))
  }

  // ==========================================================================
  // ORGAN DONATION FUNCTIONS
  // ==========================================================================

  /**
   * Register as organ donor (Patient role)
   */
  async registerOrganDonor(organType: string, medicalConditions: string): Promise<{ txHash: string; donorId: number }> {
    this.ensureInitialized()
    
    console.log('[MedLinkContract] Registering organ donor:', { organType, medicalConditions })
    
    const tx = await this.contract!.registerOrganDonor(organType, medicalConditions)
    const receipt = await tx.wait()
    
    // Extract donor ID from event logs
    const event = receipt.events?.find((e: any) => e.event === 'OrganDonorRegistered')
    const donorId = event ? event.args?.donorId.toNumber() : 0
    
    console.log('[MedLinkContract] Organ donor registered:', receipt.transactionHash)
    return {
      txHash: receipt.transactionHash,
      donorId
    }
  }

  /**
   * Request organ match (Patient role)
   */
  async requestOrganMatch(organType: string, urgency: string): Promise<{ txHash: string; requestId: number }> {
    this.ensureInitialized()
    
    console.log('[MedLinkContract] Requesting organ match:', { organType, urgency })
    
    const tx = await this.contract!.requestOrganMatch(organType, urgency)
    const receipt = await tx.wait()
    
    // Extract request ID from event logs
    const event = receipt.events?.find((e: any) => e.event === 'OrganMatchRequested')
    const requestId = event ? event.args?.requestId.toNumber() : 0
    
    console.log('[MedLinkContract] Organ match requested:', receipt.transactionHash)
    return {
      txHash: receipt.transactionHash,
      requestId
    }
  }

  /**
   * Approve organ transfer (Doctor role)
   */
  async approveOrganTransfer(donorId: number, recipientId: number): Promise<string> {
    this.ensureInitialized()
    
    console.log('[MedLinkContract] Approving organ transfer:', { donorId, recipientId })
    
    const tx = await this.contract!.approveOrganTransfer(donorId, recipientId)
    const receipt = await tx.wait()
    
    console.log('[MedLinkContract] Organ transfer approved:', receipt.transactionHash)
    return receipt.transactionHash
  }

  // ==========================================================================
  // ADMIN FUNCTIONS
  // ==========================================================================

  /**
   * Authorize doctor (Admin role)
   */
  async authorizeDoctor(doctorAddress: string): Promise<string> {
    this.ensureInitialized()
    
    console.log('[MedLinkContract] Authorizing doctor:', doctorAddress)
    
    const tx = await this.contract!.authorizeDoctor(doctorAddress)
    const receipt = await tx.wait()
    
    console.log('[MedLinkContract] Doctor authorized:', receipt.transactionHash)
    return receipt.transactionHash
  }

  /**
   * Revoke doctor authorization (Admin role)
   */
  async revokeDoctor(doctorAddress: string): Promise<string> {
    this.ensureInitialized()
    
    console.log('[MedLinkContract] Revoking doctor:', doctorAddress)
    
    const tx = await this.contract!.revokeDoctor(doctorAddress)
    const receipt = await tx.wait()
    
    console.log('[MedLinkContract] Doctor revoked:', receipt.transactionHash)
    return receipt.transactionHash
  }

  /**
   * Check if doctor is authorized (All roles)
   */
  async isAuthorizedDoctor(doctorAddress: string): Promise<boolean> {
    this.ensureInitialized()
    
    return await this.contract!.isAuthorizedDoctor(doctorAddress)
  }

  // ==========================================================================
  // UTILITY FUNCTIONS
  // ==========================================================================

  /**
   * Get contract address for current network
   */
  getContractAddress(): string {
    if (!this.chainId) return ''
    return CONTRACT_ADDRESSES[this.chainId as keyof typeof CONTRACT_ADDRESSES] || ''
  }

  /**
   * Get current network name
   */
  getNetworkName(): string {
    switch (this.chainId) {
      case 1337: return 'Ganache CLI'
      case 5777: return 'Ganache GUI'
      case 11155111: return 'Sepolia'
      default: return 'Unknown'
    }
  }
}

// Export singleton instance
export const medlinkContract = new MedLinkContract()