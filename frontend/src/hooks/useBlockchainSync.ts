/**
 * Hook for synchronized blockchain and backend operations
 * Ensures frontend, backend, and blockchain are all in sync
 */

import { useState } from 'react'
import { useContract } from '@/hooks/useContract'
import { apiService, type PatientRecord, type Diagnosis, type OrganDonation } from '@/services/api'
import { useNotificationStore } from '@/store/notificationStore'

export function useBlockchainSync() {
  const contract = useContract()
  const { addTransactionPending, updateTransactionSuccess, updateTransactionError } = useNotificationStore()
  const [isSyncing, setIsSyncing] = useState(false)

  /**
   * Execute blockchain transaction and sync with backend
   */
  const executeAndSync = async <T>(
    contractOperation: () => Promise<T | null>,
    syncOperation: (result: T) => Promise<any>,
    operationName: string
  ): Promise<T | null> => {
    setIsSyncing(true)
    const notificationId = addTransactionPending('', `${operationName} - Blockchain`)

    try {
      // Step 1: Execute blockchain transaction
      console.log(`[BlockchainSync] Step 1: Executing ${operationName} on blockchain...`)
      const blockchainResult = await contractOperation()
      
      if (!blockchainResult) {
        throw new Error('Blockchain operation failed')
      }

      updateTransactionSuccess(notificationId)
      
      // Step 2: Sync with backend
      console.log(`[BlockchainSync] Step 2: Syncing ${operationName} with backend...`)
      const backendNotificationId = addTransactionPending('', `${operationName} - Backend Sync`)
      
      try {
        const backendResult = await syncOperation(blockchainResult)
        updateTransactionSuccess(backendNotificationId)
        
        console.log(`[BlockchainSync] ✅ ${operationName} completed successfully:`, {
          blockchain: blockchainResult,
          backend: backendResult
        })
        
        return blockchainResult
      } catch (backendError: any) {
        console.error(`[BlockchainSync] ❌ Backend sync failed for ${operationName}:`, backendError)
        updateTransactionError(backendNotificationId, `Backend sync failed: ${backendError.message}`)
        
        // Blockchain succeeded but backend failed - still return result
        // In production, you might want to implement compensation logic
        return blockchainResult
      }
      
    } catch (error: any) {
      console.error(`[BlockchainSync] ❌ ${operationName} failed:`, error)
      updateTransactionError(notificationId, error.message || 'Operation failed')
      return null
    } finally {
      setIsSyncing(false)
    }
  }

  // ==========================================================================
  // PATIENT OPERATIONS
  // ==========================================================================

  /**
   * Create patient record on blockchain and sync with backend
   */
  const createPatientRecord = async (name: string, age: number, bloodType: string) => {
    return executeAndSync(
      () => contract.createPatientRecord(name, age, bloodType),
      async (result: any) => {
        return apiService.syncPatientRecord({
          blockchainId: result.patientId,
          transactionHash: result.txHash,
          name,
          age,
          bloodType,
          patientAddress: contract.contractInfo?.address || ''
        })
      },
      'Patient Record Creation'
    )
  }

  /**
   * Register organ donor on blockchain and sync with backend
   */
  const registerOrganDonor = async (organType: string, medicalConditions: string) => {
    return executeAndSync(
      () => contract.registerOrganDonor(organType, medicalConditions),
      async (result: any) => {
        return apiService.syncOrganDonor({
          blockchainId: result.donorId,
          transactionHash: result.txHash,
          organType,
          medicalConditions,
          donorAddress: contract.contractInfo?.address || ''
        })
      },
      'Organ Donor Registration'
    )
  }

  /**
   * Request organ match on blockchain and sync with backend
   */
  const requestOrganMatch = async (organType: string, urgency: string) => {
    return executeAndSync(
      () => contract.requestOrganMatch(organType, urgency),
      async (result: any) => {
        return apiService.syncOrganRequest({
          blockchainId: result.requestId,
          transactionHash: result.txHash,
          organType,
          urgency,
          patientAddress: contract.contractInfo?.address || ''
        })
      },
      'Organ Match Request'
    )
  }

  // ==========================================================================
  // DOCTOR OPERATIONS
  // ==========================================================================

  /**
   * Add diagnosis on blockchain and sync with backend
   */
  const addDiagnosis = async (patientId: number, diagnosis: string, treatment: string) => {
    return executeAndSync(
      () => contract.addDiagnosis(patientId, diagnosis, treatment),
      async (result: string) => {
        return apiService.syncDiagnosis({
          blockchainId: 0, // Diagnosis doesn't return an ID
          transactionHash: result,
          patientId,
          diagnosis,
          treatment,
          doctorAddress: contract.contractInfo?.address || ''
        })
      },
      'Diagnosis Addition'
    )
  }

  /**
   * Approve organ transfer on blockchain and sync with backend
   */
  const approveOrganTransfer = async (donorId: number, recipientId: number) => {
    return executeAndSync(
      () => contract.approveOrganTransfer(donorId, recipientId),
      async (result: string) => {
        return apiService.syncBlockchainTransaction({
          transactionHash: result,
          blockNumber: 0, // Will be filled by backend
          contractAddress: contract.contractInfo?.address || '',
          eventType: 'OrganMatchRequested',
          data: { donorId, recipientId }
        })
      },
      'Organ Transfer Approval'
    )
  }

  // ==========================================================================
  // ADMIN OPERATIONS
  // ==========================================================================

  /**
   * Authorize doctor on blockchain and sync with backend
   */
  const authorizeDoctor = async (doctorAddress: string) => {
    return executeAndSync(
      () => contract.authorizeDoctor(doctorAddress),
      async (result: string) => {
        return apiService.syncDoctorAuthorization({
          transactionHash: result,
          doctorAddress,
          authorized: true,
          adminAddress: contract.contractInfo?.address || ''
        })
      },
      'Doctor Authorization'
    )
  }

  /**
   * Revoke doctor authorization on blockchain and sync with backend
   */
  const revokeDoctor = async (doctorAddress: string) => {
    return executeAndSync(
      () => contract.revokeDoctor(doctorAddress),
      async (result: string) => {
        return apiService.syncDoctorAuthorization({
          transactionHash: result,
          doctorAddress,
          authorized: false,
          adminAddress: contract.contractInfo?.address || ''
        })
      },
      'Doctor Authorization Revocation'
    )
  }

  // ==========================================================================
  // DATA RETRIEVAL (NO SYNC NEEDED)
  // ==========================================================================

  /**
   * Get patient record from blockchain (read-only)
   */
  const getPatientRecord = contract.getPatientRecord

  /**
   * Get diagnoses from blockchain (read-only)
   */
  const getDiagnoses = contract.getDiagnoses

  /**
   * Check if doctor is authorized (read-only)
   */
  const isAuthorizedDoctor = contract.isAuthorizedDoctor

  // ==========================================================================
  // BACKEND DATA OPERATIONS
  // ==========================================================================

  /**
   * Get patient records from backend
   */
  const getBackendPatientRecords = async (walletAddress: string) => {
    try {
      const response = await apiService.getPatientRecords(walletAddress)
      return response.data
    } catch (error) {
      console.error('[BlockchainSync] Failed to get backend patient records:', error)
      return []
    }
  }

  /**
   * Get organ donors from backend
   */
  const getBackendOrganDonors = async (organType?: string) => {
    try {
      const response = await apiService.getOrganDonors(organType)
      return response.data
    } catch (error) {
      console.error('[BlockchainSync] Failed to get backend organ donors:', error)
      return []
    }
  }

  /**
   * Get organ requests from backend
   */
  const getBackendOrganRequests = async (patientAddress?: string) => {
    try {
      const response = await apiService.getOrganRequests(patientAddress)
      return response.data
    } catch (error) {
      console.error('[BlockchainSync] Failed to get backend organ requests:', error)
      return []
    }
  }

  return {
    // State
    isSyncing,
    isContractInitialized: contract.isInitialized,
    
    // Synchronized operations (write to both blockchain and backend)
    createPatientRecord,
    registerOrganDonor,
    requestOrganMatch,
    addDiagnosis,
    approveOrganTransfer,
    authorizeDoctor,
    revokeDoctor,
    
    // Read operations
    getPatientRecord,
    getDiagnoses,
    isAuthorizedDoctor,
    
    // Backend data operations
    getBackendPatientRecords,
    getBackendOrganDonors,
    getBackendOrganRequests,
    
    // Contract info
    contractInfo: contract.contractInfo
  }
}