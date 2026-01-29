/**
 * Hook for interacting with MedLink smart contract
 */

import { useState, useEffect } from 'react'
import { useWallet } from '@/hooks/useWallet'
import { useAuthStore } from '@/store/authStore'
import { useNotificationStore } from '@/store/notificationStore'
import { medlinkContract, type PatientRecord, type Diagnosis } from '@/services/contract'
import { UserRole } from '@/types'

export function useContract() {
  const { provider, signer, chainId, isConnected } = useWallet()
  const { user, isAuthenticated } = useAuthStore()
  const { addTransactionPending, updateTransactionSuccess, updateTransactionError } = useNotificationStore()
  
  const [isInitialized, setIsInitialized] = useState(false)
  const [isInitializing, setIsInitializing] = useState(false)

  // Initialize contract when wallet is connected
  useEffect(() => {
    const initContract = async () => {
      if (!isConnected || !provider || !signer || !chainId || isInitialized || isInitializing) {
        return
      }

      setIsInitializing(true)
      try {
        await medlinkContract.initialize(provider, signer, chainId)
        setIsInitialized(true)
        console.log('[useContract] Contract initialized successfully')
      } catch (error) {
        console.error('[useContract] Failed to initialize contract:', error)
        setIsInitialized(false)
      } finally {
        setIsInitializing(false)
      }
    }

    initContract()
  }, [isConnected, provider, signer, chainId, isInitialized, isInitializing])

  // Reset when wallet disconnects
  useEffect(() => {
    if (!isConnected) {
      setIsInitialized(false)
      setIsInitializing(false)
    }
  }, [isConnected])

  /**
   * Execute contract transaction with notifications
   */
  const executeTransaction = async <T>(
    operation: () => Promise<T>,
    operationName: string
  ): Promise<T | null> => {
    if (!isAuthenticated) {
      throw new Error('User not authenticated')
    }

    if (!isInitialized) {
      throw new Error('Contract not initialized')
    }

    const notificationId = addTransactionPending('', operationName)
    
    try {
      console.log(`[useContract] Executing ${operationName}...`)
      const result = await operation()
      
      // If result contains txHash, update notification with success
      updateTransactionSuccess(notificationId)
      
      console.log(`[useContract] ${operationName} completed successfully`)
      return result
    } catch (error: any) {
      console.error(`[useContract] ${operationName} failed:`, error)
      updateTransactionError(notificationId, error.message || 'Transaction failed')
      return null
    }
  }

  // ==========================================================================
  // PATIENT FUNCTIONS
  // ==========================================================================

  const createPatientRecord = async (name: string, age: number, bloodType: string) => {
    if (user?.role !== UserRole.PATIENT) {
      throw new Error('Only patients can create patient records')
    }

    return executeTransaction(
      () => medlinkContract.createPatientRecord(name, age, bloodType),
      'Creating Patient Record'
    )
  }

  const updatePatientRecord = async (patientId: number, medicalHistory: string) => {
    if (user?.role !== UserRole.PATIENT) {
      throw new Error('Only patients can update patient records')
    }

    return executeTransaction(
      () => medlinkContract.updatePatientRecord(patientId, medicalHistory),
      'Updating Patient Record'
    )
  }

  const getPatientRecord = async (patientId: number): Promise<PatientRecord | null> => {
    if (!isInitialized) return null
    
    try {
      return await medlinkContract.getPatientRecord(patientId)
    } catch (error) {
      console.error('[useContract] Failed to get patient record:', error)
      return null
    }
  }

  const registerOrganDonor = async (organType: string, medicalConditions: string) => {
    if (user?.role !== UserRole.PATIENT) {
      throw new Error('Only patients can register as organ donors')
    }

    return executeTransaction(
      () => medlinkContract.registerOrganDonor(organType, medicalConditions),
      'Registering Organ Donor'
    )
  }

  const requestOrganMatch = async (organType: string, urgency: string) => {
    if (user?.role !== UserRole.PATIENT) {
      throw new Error('Only patients can request organ matches')
    }

    return executeTransaction(
      () => medlinkContract.requestOrganMatch(organType, urgency),
      'Requesting Organ Match'
    )
  }

  // ==========================================================================
  // DOCTOR FUNCTIONS
  // ==========================================================================

  const addDiagnosis = async (patientId: number, diagnosis: string, treatment: string) => {
    if (user?.role !== UserRole.DOCTOR) {
      throw new Error('Only doctors can add diagnoses')
    }

    return executeTransaction(
      () => medlinkContract.addDiagnosis(patientId, diagnosis, treatment),
      'Adding Diagnosis'
    )
  }

  const getDiagnoses = async (patientId: number): Promise<Diagnosis[] | null> => {
    if (!isInitialized) return null
    
    try {
      return await medlinkContract.getDiagnoses(patientId)
    } catch (error) {
      console.error('[useContract] Failed to get diagnoses:', error)
      return null
    }
  }

  const approveOrganTransfer = async (donorId: number, recipientId: number) => {
    if (user?.role !== UserRole.DOCTOR) {
      throw new Error('Only doctors can approve organ transfers')
    }

    return executeTransaction(
      () => medlinkContract.approveOrganTransfer(donorId, recipientId),
      'Approving Organ Transfer'
    )
  }

  // ==========================================================================
  // ADMIN FUNCTIONS
  // ==========================================================================

  const authorizeDoctor = async (doctorAddress: string) => {
    if (user?.role !== UserRole.ADMIN) {
      throw new Error('Only admins can authorize doctors')
    }

    return executeTransaction(
      () => medlinkContract.authorizeDoctor(doctorAddress),
      'Authorizing Doctor'
    )
  }

  const revokeDoctor = async (doctorAddress: string) => {
    if (user?.role !== UserRole.ADMIN) {
      throw new Error('Only admins can revoke doctors')
    }

    return executeTransaction(
      () => medlinkContract.revokeDoctor(doctorAddress),
      'Revoking Doctor'
    )
  }

  const isAuthorizedDoctor = async (doctorAddress: string): Promise<boolean | null> => {
    if (!isInitialized) return null
    
    try {
      return await medlinkContract.isAuthorizedDoctor(doctorAddress)
    } catch (error) {
      console.error('[useContract] Failed to check doctor authorization:', error)
      return null
    }
  }

  // ==========================================================================
  // UTILITY FUNCTIONS
  // ==========================================================================

  const getContractInfo = () => {
    if (!isInitialized) return null
    
    return {
      address: medlinkContract.getContractAddress(),
      network: medlinkContract.getNetworkName(),
      chainId
    }
  }

  return {
    // State
    isInitialized,
    isInitializing,
    contractInfo: getContractInfo(),

    // Patient functions
    createPatientRecord,
    updatePatientRecord,
    getPatientRecord,
    registerOrganDonor,
    requestOrganMatch,

    // Doctor functions
    addDiagnosis,
    getDiagnoses,
    approveOrganTransfer,

    // Admin functions
    authorizeDoctor,
    revokeDoctor,
    isAuthorizedDoctor
  }
}