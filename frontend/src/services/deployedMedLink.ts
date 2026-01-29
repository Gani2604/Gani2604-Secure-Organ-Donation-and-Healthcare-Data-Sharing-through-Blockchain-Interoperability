/**
 * Real MedLink Contract Service - Using Deployed Smart Contracts
 */

import { ethers } from 'ethers'

// Deployed contract addresses from Truffle migration
const CONTRACT_ADDRESSES = {
  5777: { // Ganache GUI Network ID
    ACCESS_CONTROL: '0x4E6e93afC42c99d5D66Ef6F7154ADDBb4550e46A',
    DONOR_REGISTRY: '0x8714631D599CdCc46Ac95dF6ffff515981E9C912',
    ORGAN_ALLOCATION: '0x22fd64A029041a13092d0dc364dF6a8A7d6598d7',
    EHR_REGISTRY: '0x7F7943fE71e44ebB2234088151A1939fd20C1223'
  }
} as const

// Contract ABIs (simplified - key functions only)
const DONOR_REGISTRY_ABI = [
  "function registerDonor(string memory _organType, string memory _bloodType, string memory _medicalHistory) external",
  "function getDonorInfo(address _donor) external view returns (tuple(string organType, string bloodType, string medicalHistory, uint256 timestamp, bool isActive, bool isVerified))",
  "function getActiveDonors() external view returns (address[])",
  "event DonorRegistered(address indexed donor, string organType, string bloodType)"
]

const EHR_REGISTRY_ABI = [
  "function uploadEHR(string memory _recordHash, string memory _encryptionKey, string memory _medicalData) external",
  "function getPatientEHR(address _patient) external view returns (tuple(string recordHash, string encryptionKey, string medicalData, uint256 timestamp, bool exists))",
  "function grantConsent(address _doctor) external",
  "function revokeConsent(address _doctor) external",
  "event EHRUploaded(address indexed patient, string recordHash)"
]

const ORGAN_ALLOCATION_ABI = [
  "function createOrganRequest(string memory _organType, string memory _urgency, string memory _medicalReason) external",
  "function getOrganRequest(uint256 _requestId) external view returns (tuple(address patient, string organType, string urgency, string medicalReason, uint256 timestamp, bool isActive))",
  "function getAllRequests() external view returns (uint256[])",
  "event OrganRequestCreated(address indexed patient, uint256 indexed requestId, string organType)"
]

export interface ContractTransaction {
  hash: string
  blockNumber?: number
  gasUsed?: string
  status: 'pending' | 'confirmed' | 'failed'
}

export interface PatientEHR {
  recordHash: string
  medicalData: string
  timestamp: number
  exists: boolean
}

export interface DonorInfo {
  organType: string
  bloodType: string
  medicalHistory: string
  timestamp: number
  isActive: boolean
  isVerified: boolean
}

export class DeployedMedLinkService {
  private provider: ethers.providers.Web3Provider | null = null
  private signer: ethers.Signer | null = null
  private chainId: number | null = null
  private contracts: {
    donorRegistry?: ethers.Contract
    ehrRegistry?: ethers.Contract
    organAllocation?: ethers.Contract
  } = {}

  constructor() {}

  async initialize(provider: ethers.providers.Web3Provider, signer: ethers.Signer, chainId: number) {
    this.provider = provider
    this.signer = signer
    this.chainId = chainId

    const addresses = CONTRACT_ADDRESSES[chainId as keyof typeof CONTRACT_ADDRESSES]
    if (!addresses) {
      throw new Error(`Contracts not deployed on network ${chainId}`)
    }

    // Initialize contract instances
    this.contracts.donorRegistry = new ethers.Contract(
      addresses.DONOR_REGISTRY,
      DONOR_REGISTRY_ABI,
      signer
    )

    this.contracts.ehrRegistry = new ethers.Contract(
      addresses.EHR_REGISTRY,
      EHR_REGISTRY_ABI,
      signer
    )

    this.contracts.organAllocation = new ethers.Contract(
      addresses.ORGAN_ALLOCATION,
      ORGAN_ALLOCATION_ABI,
      signer
    )

    console.log('✅ MedLink contracts initialized with deployed addresses')
    console.log('🔗 Network:', chainId)
    console.log('📍 Contracts:', addresses)
  }

  // Patient EHR Functions
  async createPatientRecord(name: string, age: number, bloodType: string): Promise<ContractTransaction> {
    if (!this.contracts.ehrRegistry) {
      throw new Error('EHR Registry not initialized')
    }

    try {
      const medicalData = JSON.stringify({ name, age, bloodType, timestamp: Date.now() })
      const recordHash = ethers.utils.keccak256(ethers.utils.toUtf8Bytes(medicalData))
      
      console.log('📝 Creating patient EHR record...')
      
      const tx = await this.contracts.ehrRegistry.uploadEHR(
        recordHash,
        'encrypted_key_placeholder',
        medicalData
      )
      
      console.log('🔄 Transaction sent:', tx.hash)
      
      const receipt = await tx.wait()
      console.log('✅ Patient record created in block:', receipt.blockNumber)
      
      return {
        hash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        status: 'confirmed'
      }
    } catch (error) {
      console.error('❌ Failed to create patient record:', error)
      throw error
    }
  }

  // Organ Donor Functions
  async registerOrganDonor(organType: string, bloodType: string): Promise<ContractTransaction> {
    if (!this.contracts.donorRegistry) {
      throw new Error('Donor Registry not initialized')
    }

    try {
      console.log('🩸 Registering organ donor...')
      
      const tx = await this.contracts.donorRegistry.registerDonor(
        organType,
        bloodType,
        'Healthy donor - no medical history'
      )
      
      const receipt = await tx.wait()
      console.log('✅ Organ donor registered in block:', receipt.blockNumber)
      
      return {
        hash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        status: 'confirmed'
      }
    } catch (error) {
      console.error('❌ Failed to register organ donor:', error)
      throw error
    }
  }

  // Organ Request Functions
  async requestOrganMatch(organType: string, urgency: string): Promise<ContractTransaction> {
    if (!this.contracts.organAllocation) {
      throw new Error('Organ Allocation not initialized')
    }

    try {
      console.log('🫀 Creating organ request...')
      
      const tx = await this.contracts.organAllocation.createOrganRequest(
        organType,
        urgency,
        'Medical necessity for organ transplant'
      )
      
      const receipt = await tx.wait()
      console.log('✅ Organ request created in block:', receipt.blockNumber)
      
      return {
        hash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        status: 'confirmed'
      }
    } catch (error) {
      console.error('❌ Failed to create organ request:', error)
      throw error
    }
  }

  // Data Retrieval Functions
  async getPatientEHR(patientAddress: string): Promise<PatientEHR | null> {
    if (!this.contracts.ehrRegistry) {
      throw new Error('EHR Registry not initialized')
    }

    try {
      const ehr = await this.contracts.ehrRegistry.getPatientEHR(patientAddress)
      
      if (!ehr.exists) {
        return null
      }

      return {
        recordHash: ehr.recordHash,
        medicalData: ehr.medicalData,
        timestamp: ehr.timestamp.toNumber(),
        exists: ehr.exists
      }
    } catch (error) {
      console.error('❌ Failed to get patient EHR:', error)
      return null
    }
  }

  async getDonorInfo(donorAddress: string): Promise<DonorInfo | null> {
    if (!this.contracts.donorRegistry) {
      throw new Error('Donor Registry not initialized')
    }

    try {
      const donor = await this.contracts.donorRegistry.getDonorInfo(donorAddress)
      
      return {
        organType: donor.organType,
        bloodType: donor.bloodType,
        medicalHistory: donor.medicalHistory,
        timestamp: donor.timestamp.toNumber(),
        isActive: donor.isActive,
        isVerified: donor.isVerified
      }
    } catch (error) {
      console.error('❌ Failed to get donor info:', error)
      return null
    }
  }

  // Blockchain Status
  async getBlockchainStatus() {
    if (!this.provider || !this.signer) {
      throw new Error('Provider not initialized')
    }

    const network = await this.provider.getNetwork()
    const blockNumber = await this.provider.getBlockNumber()
    const signerAddress = await this.signer.getAddress()
    const balance = await this.provider.getBalance(signerAddress)

    return {
      chainId: network.chainId,
      currentBlock: blockNumber,
      userAddress: signerAddress,
      balance: ethers.utils.formatEther(balance),
      contractAddresses: CONTRACT_ADDRESSES[network.chainId as keyof typeof CONTRACT_ADDRESSES],
      isConnected: true
    }
  }

  reset() {
    this.provider = null
    this.signer = null
    this.chainId = null
    this.contracts = {}
    console.log('🔄 MedLink contract service reset')
  }
}

// Export singleton instance
export const deployedMedLink = new DeployedMedLinkService()