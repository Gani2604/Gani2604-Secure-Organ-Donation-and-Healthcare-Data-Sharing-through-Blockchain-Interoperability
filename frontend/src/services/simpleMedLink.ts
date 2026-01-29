/**
 * Simplified MedLink Blockchain Service
 * Direct blockchain operations without complex smart contracts
 */

import { ethers } from 'ethers'

// Ganache account mapping (roles to addresses)
const GANACHE_ACCOUNTS = {
  doctor: '0x3163A00111011af736dC11C253C854BEEd3768ac',  // First account
  patient: '0xE72D820147576dBD3C4E5b806e4195654C4557dA', // Second account
  admin: '0x31f29a8490C37b3AB3831a9CE8c8964482D79668'   // Third account
} as const

export interface BlockchainTransaction {
  hash: string
  blockNumber: number
  gasUsed: string
  type: 'patient_record' | 'doctor_auth' | 'organ_donation' | 'organ_request'
  data: string
}

export interface PatientRecord {
  id: string
  name: string
  age: number
  bloodType: string
  patientAddress: string
  transactionHash: string
}

export class SimpleMedLinkService {
  private provider: ethers.providers.Web3Provider | null = null
  private signer: ethers.Signer | null = null
  private chainId: number | null = null

  constructor() {}

  /**
   * Initialize with wallet provider
   */
  async initialize(provider: ethers.providers.Web3Provider, signer: ethers.Signer, chainId: number) {
    this.provider = provider
    this.signer = signer
    this.chainId = chainId
    
    console.log('✅ MedLink blockchain service initialized')
    console.log('🌐 Chain ID:', chainId)
    console.log('👤 Signer address:', await signer.getAddress())
  }

  /**
   * Create a patient record on blockchain
   */
  async createPatientRecord(name: string, age: number, bloodType: string): Promise<PatientRecord> {
    if (!this.signer) {
      throw new Error('Blockchain service not initialized')
    }

    try {
      const signerAddress = await this.signer.getAddress()
      const recordData = `PATIENT_RECORD:${name}_Age_${age}_BloodType_${bloodType}`
      
      console.log('📝 Creating patient record on blockchain...')
      
      // Send transaction with patient data
      const tx = await this.signer.sendTransaction({
        to: GANACHE_ACCOUNTS.admin, // Send to admin for registration
        value: ethers.utils.parseEther('0.001'), // Small registration fee
        data: ethers.utils.hexlify(ethers.utils.toUtf8Bytes(recordData))
      })
      
      console.log('🔄 Transaction sent:', tx.hash)
      
      // Wait for confirmation
      const receipt = await tx.wait()
      console.log('✅ Patient record confirmed in block:', receipt.blockNumber)
      
      // Create patient record object
      const patientRecord: PatientRecord = {
        id: receipt.blockNumber.toString(), // Use block number as ID for simplicity
        name,
        age,
        bloodType,
        patientAddress: signerAddress,
        transactionHash: tx.hash
      }
      
      return patientRecord
      
    } catch (error) {
      console.error('❌ Failed to create patient record:', error)
      throw error
    }
  }

  /**
   * Register as organ donor on blockchain
   */
  async registerOrganDonor(organType: string, medicalConditions: string): Promise<BlockchainTransaction> {
    if (!this.signer) {
      throw new Error('Blockchain service not initialized')
    }

    try {
      const donationData = `ORGAN_DONATION:${organType}_Conditions_${medicalConditions}`
      
      console.log('❤️ Registering organ donation on blockchain...')
      
      const tx = await this.signer.sendTransaction({
        to: GANACHE_ACCOUNTS.admin,
        value: ethers.utils.parseEther('0.002'),
        data: ethers.utils.hexlify(ethers.utils.toUtf8Bytes(donationData))
      })
      
      const receipt = await tx.wait()
      console.log('✅ Organ donation registered in block:', receipt.blockNumber)
      
      return {
        hash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        type: 'organ_donation',
        data: donationData
      }
      
    } catch (error) {
      console.error('❌ Failed to register organ donation:', error)
      throw error
    }
  }

  /**
   * Request organ match on blockchain
   */
  async requestOrganMatch(organType: string, urgency: string): Promise<BlockchainTransaction> {
    if (!this.signer) {
      throw new Error('Blockchain service not initialized')
    }

    try {
      const requestData = `ORGAN_REQUEST:${organType}_Urgency_${urgency}`
      
      console.log('🫀 Requesting organ match on blockchain...')
      
      const tx = await this.signer.sendTransaction({
        to: GANACHE_ACCOUNTS.admin,
        value: ethers.utils.parseEther('0.003'),
        data: ethers.utils.hexlify(ethers.utils.toUtf8Bytes(requestData))
      })
      
      const receipt = await tx.wait()
      console.log('✅ Organ request registered in block:', receipt.blockNumber)
      
      return {
        hash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        type: 'organ_request',
        data: requestData
      }
      
    } catch (error) {
      console.error('❌ Failed to request organ match:', error)
      throw error
    }
  }

  /**
   * Authorize doctor (admin function)
   */
  async authorizeDoctor(doctorAddress: string): Promise<BlockchainTransaction> {
    if (!this.signer) {
      throw new Error('Blockchain service not initialized')
    }

    try {
      const authData = `DOCTOR_AUTH:${doctorAddress}`
      
      console.log('⚕️ Authorizing doctor on blockchain...')
      
      const tx = await this.signer.sendTransaction({
        to: doctorAddress,
        value: ethers.utils.parseEther('0.005'),
        data: ethers.utils.hexlify(ethers.utils.toUtf8Bytes(authData))
      })
      
      const receipt = await tx.wait()
      console.log('✅ Doctor authorized in block:', receipt.blockNumber)
      
      return {
        hash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        type: 'doctor_auth',
        data: authData
      }
      
    } catch (error) {
      console.error('❌ Failed to authorize doctor:', error)
      throw error
    }
  }

  /**
   * Get blockchain status
   */
  async getBlockchainStatus() {
    if (!this.provider) {
      throw new Error('Provider not initialized')
    }

    try {
      const network = await this.provider.getNetwork()
      const blockNumber = await this.provider.getBlockNumber()
      const signerAddress = this.signer ? await this.signer.getAddress() : null
      const balance = signerAddress ? await this.provider.getBalance(signerAddress) : null

      return {
        chainId: network.chainId,
        currentBlock: blockNumber,
        userAddress: signerAddress,
        balance: balance ? ethers.utils.formatEther(balance) : null,
        isConnected: !!this.signer
      }
    } catch (error) {
      console.error('❌ Failed to get blockchain status:', error)
      throw error
    }
  }

  /**
   * Reset connection
   */
  reset() {
    this.provider = null
    this.signer = null
    this.chainId = null
    console.log('🔄 MedLink blockchain service reset')
  }
}

// Export singleton instance
export const medLinkBlockchain = new SimpleMedLinkService()