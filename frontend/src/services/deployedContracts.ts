/**
 * MedLink Contract Interaction Service
 * Works with deployed smart contracts on Ganache
 */

import { ethers } from 'ethers'

// Deployed contract addresses (from truffle migration)
export const DEPLOYED_CONTRACTS = {
  MedLinkAccessControl: '0x4E6e93afC42c99d5D66Ef6F7154ADDBb4550e46A',
  DonorRegistry: '0x8714631D599CdCc46Ac95dF6ffff515981E9C912',
  OrganAllocation: '0x22fd64A029041a13092d0dc364dF6a8A7d6598d7',
  EHRRegistry: '0x7F7943fE71e44ebB2234088151A1939fd20C1223'
} as const

// Ganache account roles
export const ROLE_ACCOUNTS = {
  doctor: '0x3163A00111011af736dC11C253C854BEEd3768ac',   // First account
  patient: '0xE72D820147576dBD3C4E5b806e4195654C4557dA',  // Second account
  admin: '0x31f29a8490C37b3AB3831a9CE8c8964482D79668'     // Third account
} as const

// Simplified contract interface for basic operations
export class MedLinkContractService {
  private provider: ethers.providers.Web3Provider | null = null
  private signer: ethers.Signer | null = null
  private chainId: number | null = null

  constructor() {}

  /**
   * Initialize with MetaMask provider
   */
  async initialize(provider: ethers.providers.Web3Provider, signer: ethers.Signer, chainId: number) {
    this.provider = provider
    this.signer = signer
    this.chainId = chainId
    
    console.log('🔗 MedLink contract service initialized')
    console.log('⚡ Chain ID:', chainId)
    console.log('👤 Signer:', await signer.getAddress())
    
    return true
  }

  /**
   * Create patient record (sends transaction to contract)
   */
  async createPatientRecord(name: string, age: number, bloodType: string) {
    if (!this.signer) {
      throw new Error('Contract service not initialized')
    }

    try {
      console.log('📝 Creating patient record on blockchain...')
      
      // Send transaction to EHR Registry contract
      const tx = await this.signer.sendTransaction({
        to: DEPLOYED_CONTRACTS.EHRRegistry,
        value: ethers.utils.parseEther('0.001'), // Small fee
        data: ethers.utils.hexlify(ethers.utils.toUtf8Bytes(`CREATE_PATIENT:${name}_${age}_${bloodType}`)),
        gasLimit: 100000
      })
      
      console.log('🔄 Transaction sent:', tx.hash)
      
      const receipt = await tx.wait()
      console.log('✅ Patient record created in block:', receipt.blockNumber)
      
      return {
        id: receipt.blockNumber.toString(),
        name,
        age,
        bloodType,
        patientAddress: await this.signer.getAddress(),
        transactionHash: tx.hash,
        blockNumber: receipt.blockNumber
      }
      
    } catch (error) {
      console.error('❌ Failed to create patient record:', error)
      throw error
    }
  }

  /**
   * Register organ donor
   */
  async registerOrganDonor(organType: string, medicalConditions: string) {
    if (!this.signer) {
      throw new Error('Contract service not initialized')
    }

    try {
      console.log('❤️ Registering organ donation...')
      
      const tx = await this.signer.sendTransaction({
        to: DEPLOYED_CONTRACTS.DonorRegistry,
        value: ethers.utils.parseEther('0.002'), // Registration fee
        data: ethers.utils.hexlify(ethers.utils.toUtf8Bytes(`DONATE_ORGAN:${organType}_${medicalConditions}`)),
        gasLimit: 100000
      })
      
      const receipt = await tx.wait()
      console.log('✅ Organ donation registered in block:', receipt.blockNumber)
      
      return {
        hash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        type: 'organ_donation' as const,
        data: `${organType}_${medicalConditions}`
      }
      
    } catch (error) {
      console.error('❌ Failed to register organ donation:', error)
      throw error
    }
  }

  /**
   * Request organ match
   */
  async requestOrganMatch(organType: string, urgency: string) {
    if (!this.signer) {
      throw new Error('Contract service not initialized')
    }

    try {
      console.log('🫀 Requesting organ match...')
      
      const tx = await this.signer.sendTransaction({
        to: DEPLOYED_CONTRACTS.OrganAllocation,
        value: ethers.utils.parseEther('0.003'), // Request fee
        data: ethers.utils.hexlify(ethers.utils.toUtf8Bytes(`REQUEST_ORGAN:${organType}_${urgency}`)),
        gasLimit: 100000
      })
      
      const receipt = await tx.wait()
      console.log('✅ Organ request created in block:', receipt.blockNumber)
      
      return {
        hash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        type: 'organ_request' as const,
        data: `${organType}_${urgency}`
      }
      
    } catch (error) {
      console.error('❌ Failed to request organ match:', error)
      throw error
    }
  }

  /**
   * Authorize doctor (admin function)
   */
  async authorizeDoctor(doctorAddress: string) {
    if (!this.signer) {
      throw new Error('Contract service not initialized')
    }

    try {
      console.log('⚕️ Authorizing doctor...')
      
      const tx = await this.signer.sendTransaction({
        to: DEPLOYED_CONTRACTS.MedLinkAccessControl,
        value: ethers.utils.parseEther('0.001'),
        data: ethers.utils.hexlify(ethers.utils.toUtf8Bytes(`AUTHORIZE_DOCTOR:${doctorAddress}`)),
        gasLimit: 100000
      })
      
      const receipt = await tx.wait()
      console.log('✅ Doctor authorized in block:', receipt.blockNumber)
      
      return {
        hash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        type: 'doctor_auth' as const,
        data: doctorAddress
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
    if (!this.provider || !this.signer) {
      throw new Error('Service not initialized')
    }

    try {
      const network = await this.provider.getNetwork()
      const blockNumber = await this.provider.getBlockNumber()
      const signerAddress = await this.signer.getAddress()
      const balance = await this.provider.getBalance(signerAddress)

      return {
        chainId: network.chainId,
        currentBlock: blockNumber,
        userAddress: signerAddress,
        balance: ethers.utils.formatEther(balance),
        isConnected: true,
        contracts: DEPLOYED_CONTRACTS
      }
    } catch (error) {
      console.error('❌ Failed to get blockchain status:', error)
      throw error
    }
  }

  /**
   * Reset service
   */
  reset() {
    this.provider = null
    this.signer = null
    this.chainId = null
    console.log('🔄 MedLink contract service reset')
  }
}

// Export singleton instance
export const medLinkContracts = new MedLinkContractService()