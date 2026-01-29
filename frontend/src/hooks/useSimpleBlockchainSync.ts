/**
 * Simplified Blockchain Sync Hook
 * Handles real blockchain operations with Ganache
 */

import { useState, useEffect } from 'react'
import { useWallet } from '@/hooks/useWallet'
import { medLinkBlockchain, PatientRecord, BlockchainTransaction } from '@/services/simpleMedLink'

export interface BlockchainSyncState {
  isInitialized: boolean
  isSyncing: boolean
  blockchainStatus: {
    chainId: number | null
    currentBlock: number | null
    userAddress: string | null
    balance: string | null
    isConnected: boolean
  } | null
  lastTransaction: BlockchainTransaction | null
  error: string | null
}

export function useSimpleBlockchainSync() {
  const { provider, signer, chainId, isConnected } = useWallet()
  
  const [state, setState] = useState<BlockchainSyncState>({
    isInitialized: false,
    isSyncing: false,
    blockchainStatus: null,
    lastTransaction: null,
    error: null
  })

  // Initialize blockchain service when wallet connects
  useEffect(() => {
    if (provider && signer && chainId && isConnected) {
      initializeBlockchain()
    } else {
      setState(prev => ({
        ...prev,
        isInitialized: false,
        blockchainStatus: null
      }))
    }
  }, [provider, signer, chainId, isConnected])

  const initializeBlockchain = async () => {
    try {
      setState(prev => ({ ...prev, isSyncing: true, error: null }))
      
      await medLinkBlockchain.initialize(provider!, signer!, chainId!)
      
      // Get initial blockchain status
      const status = await medLinkBlockchain.getBlockchainStatus()
      
      setState(prev => ({
        ...prev,
        isInitialized: true,
        isSyncing: false,
        blockchainStatus: status
      }))
      
      console.log('✅ Simple blockchain sync initialized')
    } catch (error) {
      console.error('❌ Failed to initialize blockchain sync:', error)
      setState(prev => ({
        ...prev,
        isInitialized: false,
        isSyncing: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }))
    }
  }

  const createPatientRecord = async (name: string, age: number, bloodType: string): Promise<PatientRecord | null> => {
    if (!state.isInitialized) {
      throw new Error('Blockchain not initialized')
    }

    try {
      setState(prev => ({ ...prev, isSyncing: true, error: null }))
      
      console.log('🔄 Creating patient record on blockchain...')
      const record = await medLinkBlockchain.createPatientRecord(name, age, bloodType)
      
      // Update blockchain status
      const status = await medLinkBlockchain.getBlockchainStatus()
      
      setState(prev => ({
        ...prev,
        isSyncing: false,
        blockchainStatus: status,
        lastTransaction: {
          hash: record.transactionHash,
          blockNumber: parseInt(record.id),
          gasUsed: '21000', // Estimated
          type: 'patient_record',
          data: `${name}_${age}_${bloodType}`
        }
      }))
      
      console.log('✅ Patient record created successfully:', record)
      return record
      
    } catch (error) {
      console.error('❌ Failed to create patient record:', error)
      setState(prev => ({
        ...prev,
        isSyncing: false,
        error: error instanceof Error ? error.message : 'Failed to create patient record'
      }))
      return null
    }
  }

  const registerOrganDonor = async (organType: string, medicalConditions: string): Promise<BlockchainTransaction | null> => {
    if (!state.isInitialized) {
      throw new Error('Blockchain not initialized')
    }

    try {
      setState(prev => ({ ...prev, isSyncing: true, error: null }))
      
      console.log('🔄 Registering organ donation on blockchain...')
      const transaction = await medLinkBlockchain.registerOrganDonor(organType, medicalConditions)
      
      // Update blockchain status
      const status = await medLinkBlockchain.getBlockchainStatus()
      
      setState(prev => ({
        ...prev,
        isSyncing: false,
        blockchainStatus: status,
        lastTransaction: transaction
      }))
      
      console.log('✅ Organ donation registered successfully:', transaction)
      return transaction
      
    } catch (error) {
      console.error('❌ Failed to register organ donation:', error)
      setState(prev => ({
        ...prev,
        isSyncing: false,
        error: error instanceof Error ? error.message : 'Failed to register organ donation'
      }))
      return null
    }
  }

  const requestOrganMatch = async (organType: string, urgency: string): Promise<BlockchainTransaction | null> => {
    if (!state.isInitialized) {
      throw new Error('Blockchain not initialized')
    }

    try {
      setState(prev => ({ ...prev, isSyncing: true, error: null }))
      
      console.log('🔄 Requesting organ match on blockchain...')
      const transaction = await medLinkBlockchain.requestOrganMatch(organType, urgency)
      
      // Update blockchain status
      const status = await medLinkBlockchain.getBlockchainStatus()
      
      setState(prev => ({
        ...prev,
        isSyncing: false,
        blockchainStatus: status,
        lastTransaction: transaction
      }))
      
      console.log('✅ Organ match request created successfully:', transaction)
      return transaction
      
    } catch (error) {
      console.error('❌ Failed to request organ match:', error)
      setState(prev => ({
        ...prev,
        isSyncing: false,
        error: error instanceof Error ? error.message : 'Failed to request organ match'
      }))
      return null
    }
  }

  const authorizeDoctor = async (doctorAddress: string): Promise<BlockchainTransaction | null> => {
    if (!state.isInitialized) {
      throw new Error('Blockchain not initialized')
    }

    try {
      setState(prev => ({ ...prev, isSyncing: true, error: null }))
      
      console.log('🔄 Authorizing doctor on blockchain...')
      const transaction = await medLinkBlockchain.authorizeDoctor(doctorAddress)
      
      // Update blockchain status
      const status = await medLinkBlockchain.getBlockchainStatus()
      
      setState(prev => ({
        ...prev,
        isSyncing: false,
        blockchainStatus: status,
        lastTransaction: transaction
      }))
      
      console.log('✅ Doctor authorized successfully:', transaction)
      return transaction
      
    } catch (error) {
      console.error('❌ Failed to authorize doctor:', error)
      setState(prev => ({
        ...prev,
        isSyncing: false,
        error: error instanceof Error ? error.message : 'Failed to authorize doctor'
      }))
      return null
    }
  }

  const refreshBlockchainStatus = async () => {
    if (!state.isInitialized) return

    try {
      const status = await medLinkBlockchain.getBlockchainStatus()
      setState(prev => ({
        ...prev,
        blockchainStatus: status
      }))
    } catch (error) {
      console.error('❌ Failed to refresh blockchain status:', error)
    }
  }

  return {
    // State
    isInitialized: state.isInitialized,
    isSyncing: state.isSyncing,
    blockchainStatus: state.blockchainStatus,
    lastTransaction: state.lastTransaction,
    error: state.error,
    
    // Operations
    createPatientRecord,
    registerOrganDonor,
    requestOrganMatch,
    authorizeDoctor,
    refreshBlockchainStatus
  }
}