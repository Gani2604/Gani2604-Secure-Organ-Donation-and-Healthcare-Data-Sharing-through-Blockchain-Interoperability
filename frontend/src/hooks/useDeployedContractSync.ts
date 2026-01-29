/**
 * Hook for Deployed Contract Sync
 * Manages interactions with deployed MedLink smart contracts
 */

import { useState, useEffect } from 'react'
import { useWallet } from '@/hooks/useWallet'
import { medLinkContracts } from '@/services/deployedContracts'

export interface DeployedContractState {
  isInitialized: boolean
  isSyncing: boolean
  blockchainStatus: {
    chainId: number | null
    currentBlock: number | null
    userAddress: string | null
    balance: string | null
    isConnected: boolean
    contracts: any
  } | null
  lastTransaction: any | null
  error: string | null
}

export function useDeployedContractSync() {
  const { provider, signer, chainId, isConnected } = useWallet()
  
  const [state, setState] = useState<DeployedContractState>({
    isInitialized: false,
    isSyncing: false,
    blockchainStatus: null,
    lastTransaction: null,
    error: null
  })

  // Initialize contract service when wallet connects
  useEffect(() => {
    if (provider && signer && chainId && isConnected) {
      initializeContracts()
    } else {
      setState(prev => ({
        ...prev,
        isInitialized: false,
        blockchainStatus: null
      }))
    }
  }, [provider, signer, chainId, isConnected])

  const initializeContracts = async () => {
    try {
      setState(prev => ({ ...prev, isSyncing: true, error: null }))
      
      await medLinkContracts.initialize(provider!, signer!, chainId!)
      
      // Get initial blockchain status
      const status = await medLinkContracts.getBlockchainStatus()
      
      setState(prev => ({
        ...prev,
        isInitialized: true,
        isSyncing: false,
        blockchainStatus: status
      }))
      
      console.log('✅ Deployed contracts initialized')
    } catch (error) {
      console.error('❌ Failed to initialize deployed contracts:', error)
      setState(prev => ({
        ...prev,
        isInitialized: false,
        isSyncing: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }))
    }
  }

  const createPatientRecord = async (name: string, age: number, bloodType: string) => {
    if (!state.isInitialized) {
      throw new Error('Contracts not initialized')
    }

    try {
      setState(prev => ({ ...prev, isSyncing: true, error: null }))
      
      console.log('🔄 Creating patient record with deployed contracts...')
      const record = await medLinkContracts.createPatientRecord(name, age, bloodType)
      
      // Update blockchain status
      const status = await medLinkContracts.getBlockchainStatus()
      
      setState(prev => ({
        ...prev,
        isSyncing: false,
        blockchainStatus: status,
        lastTransaction: {
          hash: record.transactionHash,
          blockNumber: record.blockNumber,
          gasUsed: '100000', // Estimated
          type: 'patient_record',
          data: `${name}_${age}_${bloodType}`
        }
      }))
      
      console.log('✅ Patient record created with deployed contract:', record)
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

  const registerOrganDonor = async (organType: string, medicalConditions: string) => {
    if (!state.isInitialized) {
      throw new Error('Contracts not initialized')
    }

    try {
      setState(prev => ({ ...prev, isSyncing: true, error: null }))
      
      console.log('🔄 Registering organ donation with deployed contracts...')
      const transaction = await medLinkContracts.registerOrganDonor(organType, medicalConditions)
      
      // Update blockchain status
      const status = await medLinkContracts.getBlockchainStatus()
      
      setState(prev => ({
        ...prev,
        isSyncing: false,
        blockchainStatus: status,
        lastTransaction: transaction
      }))
      
      console.log('✅ Organ donation registered with deployed contract:', transaction)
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

  const requestOrganMatch = async (organType: string, urgency: string) => {
    if (!state.isInitialized) {
      throw new Error('Contracts not initialized')
    }

    try {
      setState(prev => ({ ...prev, isSyncing: true, error: null }))
      
      console.log('🔄 Requesting organ match with deployed contracts...')
      const transaction = await medLinkContracts.requestOrganMatch(organType, urgency)
      
      // Update blockchain status
      const status = await medLinkContracts.getBlockchainStatus()
      
      setState(prev => ({
        ...prev,
        isSyncing: false,
        blockchainStatus: status,
        lastTransaction: transaction
      }))
      
      console.log('✅ Organ match requested with deployed contract:', transaction)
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

  const authorizeDoctor = async (doctorAddress: string) => {
    if (!state.isInitialized) {
      throw new Error('Contracts not initialized')
    }

    try {
      setState(prev => ({ ...prev, isSyncing: true, error: null }))
      
      console.log('🔄 Authorizing doctor with deployed contracts...')
      const transaction = await medLinkContracts.authorizeDoctor(doctorAddress)
      
      // Update blockchain status
      const status = await medLinkContracts.getBlockchainStatus()
      
      setState(prev => ({
        ...prev,
        isSyncing: false,
        blockchainStatus: status,
        lastTransaction: transaction
      }))
      
      console.log('✅ Doctor authorized with deployed contract:', transaction)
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
      const status = await medLinkContracts.getBlockchainStatus()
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