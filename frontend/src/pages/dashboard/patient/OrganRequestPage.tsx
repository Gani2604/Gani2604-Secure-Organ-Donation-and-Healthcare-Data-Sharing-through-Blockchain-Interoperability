import { OrganRequestForm } from '@/components/patient/OrganRequestForm'
import { OrganRequestForm as OrganRequestFormType } from '@/types'
import { useWalletStore } from '@/store/walletStore'
import { useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCircle } from 'lucide-react'
import { apiService } from '@/services/api'
import { SuccessDialog } from '@/components/ui/success-dialog'
import { ethers } from 'ethers'
import { CONTRACT_ADDRESSES, CHAIN_IDS } from '@/utils/constants'

export function OrganRequestPage() {
  const { address, isConnected, connect } = useWalletStore()
  const [submissionStatus, setSubmissionStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [requestId, setRequestId] = useState<string>('')
  const [txHash, setTxHash] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string>('')

  const ORGAN_ALLOCATION_ABI = [
    // Enums compile down to uint8
    'function createOrganRequest(uint8 _organType, uint8 _urgency, uint8 _bloodType, string _medicalNotes)'
  ] as const

  const toOrganEnum = (organType: string): number => {
    const key = String(organType || '').toUpperCase()
    const map: Record<string, number> = {
      HEART: 0,
      LIVER: 1,
      KIDNEY: 2,
      LUNGS: 3,
      LUNG: 3,
      PANCREAS: 4,
      // Frontend-only organ options: map to closest supported type
      CORNEA: 2,
      INTESTINE: 1,
      TISSUE: 2,
      BONE_MARROW: 2
    }
    return map[key] ?? 0
  }

  const toBloodEnum = (bloodType: string): number => {
    const key = String(bloodType || '').toUpperCase()
    const map: Record<string, number> = {
      A_POS: 0,
      A_NEG: 1,
      B_POS: 2,
      B_NEG: 3,
      O_POS: 4,
      O_NEG: 5,
      AB_POS: 6,
      AB_NEG: 7
    }
    return map[key] ?? 4
  }

  const toUrgencyEnum = (urgencyLevel: number): number => {
    // UI: 1..5 (LOW..EMERGENCY). Contract: 0..3 (LOW..CRITICAL)
    const raw = Number(urgencyLevel) - 1
    if (raw <= 0) return 0
    if (raw === 1) return 1
    if (raw === 2) return 2
    return 3
  }

  const handleRequestSubmit = async (formData: OrganRequestFormType & { age: number; bloodType: string; contactPhone: string }) => {
    try {
      setSubmissionStatus('loading')
      console.log('📝 Submitting organ request:', formData)

      // 1) Send the blockchain transaction from MetaMask (this triggers the confirmation popup)
      if (!isConnected) {
        const ok = await connect()
        if (!ok) throw new Error('Please connect MetaMask to submit an on-chain request.')
      }

      const wallet = useWalletStore.getState()
      const activeSigner = wallet.signer
      const activeAddress = wallet.address
      const activeChainId = wallet.chainId

      if (!activeSigner || !activeAddress) {
        throw new Error('Wallet signer not available. Please reconnect MetaMask.')
      }

      const cid = Number(activeChainId || 0)
      if (cid !== CHAIN_IDS.GANACHE_GUI && cid !== CHAIN_IDS.GANACHE_CLI) {
        throw new Error(`Wrong network (chainId=${cid}). Switch MetaMask to Ganache.`)
      }

      const organEnum = toOrganEnum(formData.organType)
      const bloodEnum = toBloodEnum(formData.bloodType)
      const urgencyEnum = toUrgencyEnum(formData.urgencyLevel)

      const organAllocation = new ethers.Contract(
        CONTRACT_ADDRESSES.OrganAllocation,
        ORGAN_ALLOCATION_ABI,
        activeSigner
      )

      let metaMaskTxHash = ''
      let metaMaskGasUsed = ''
      try {
        const tx = await organAllocation.createOrganRequest(
          organEnum,
          urgencyEnum,
          bloodEnum,
          formData.medicalNotes
        )

        metaMaskTxHash = tx.hash
        const receipt = await tx.wait()
        metaMaskGasUsed = receipt?.gasUsed ? receipt.gasUsed.toString() : ''
      } catch (err: any) {
        const message =
          err?.reason ||
          err?.data?.message ||
          err?.message ||
          'Transaction failed or was rejected in MetaMask.'

        // Common cause: the connected wallet doesn't have the PATIENT role.
        if (String(message).toLowerCase().includes('only patient')) {
          throw new Error('MetaMask account is not a PATIENT on-chain. Grant PATIENT role to this wallet, then retry.')
        }

        throw new Error(message)
      }
      
      // Create FormData for file upload
      const apiFormData = new FormData()
      apiFormData.append('organType', formData.organType)
      apiFormData.append('urgency', formData.urgencyLevel.toString())
      apiFormData.append('bloodType', formData.bloodType) // Use user-provided blood type
      apiFormData.append('patientName', 'Patient ' + (activeAddress?.slice(0, 6) || 'Unknown')) // Generate name from address
      apiFormData.append('age', formData.age.toString())
      apiFormData.append('contactPhone', formData.contactPhone)
      apiFormData.append('medicalCondition', formData.medicalNotes)
      apiFormData.append('hospitalName', 'City Hospital')
      apiFormData.append('patientAddress', activeAddress || '')

      // Pass MetaMask tx hash so backend can store without signing
      if (metaMaskTxHash) apiFormData.append('txHash', metaMaskTxHash)
      if (metaMaskGasUsed) apiFormData.append('gasUsed', metaMaskGasUsed)
      
      // Add doctor's report if exists
      if (formData.medicalReport) {
        apiFormData.append('doctorReport', formData.medicalReport)
      }
      
      // Call backend API
      const response = await apiService.createOrganRequest(apiFormData)
      
      if (response.success) {
        setRequestId(response.data.requestId)
        setTxHash(response.data.txHash)
        setSubmissionStatus('success')
        
        console.log('✅ Request submitted successfully!')
        console.log('📋 Request ID:', response.data.requestId)
        console.log('🔗 Transaction Hash:', response.data.txHash)
        console.log('⛽ Gas Used:', response.data.gasUsed)
        
        // Fetch and log transaction details
        if (response.data.txHash) {
          try {
            const txDetails = await apiService.getTransactionDetails(response.data.txHash)
            console.log('📊 Transaction Details:', txDetails)
          } catch (err) {
            console.warn('Could not fetch tx details:', err)
          }
        }
      } else {
        throw new Error(response.message || 'Failed to submit request')
      }
      
    } catch (error: any) {
      console.error('❌ Error submitting request:', error)
      setErrorMessage(error.message || 'Unknown error occurred')
      setSubmissionStatus('error')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Create Organ Request</h1>
        <p className="text-gray-600">
          Request an organ for transplantation. Your request will be matched with compatible donors.
        </p>
      </div>

      {submissionStatus === 'success' && (
        <SuccessDialog
          open
          onOpenChange={(open) => {
            if (!open) setSubmissionStatus('idle')
          }}
          title="Organ Request Submitted"
          message="Your request was submitted successfully."
          details={[
            { label: 'Request ID', value: requestId, mono: true },
            { label: 'TX Hash', value: txHash, mono: true },
            { label: 'Status', value: 'Pending' }
          ]}
          ganacheText="For more details view in Ganache."
        />
      )}

      {submissionStatus === 'error' && (
        <Alert className="bg-red-50 border-red-200">
          <AlertCircle className="h-5 w-5 text-red-600" />
          <AlertDescription className="text-red-800">
            <strong>Submission Failed</strong>
            <br />
            {errorMessage || 'There was an error submitting your request. Please try again.'}
          </AlertDescription>
        </Alert>
      )}

      <OrganRequestForm onSubmit={handleRequestSubmit} />
    </div>
  )
}
