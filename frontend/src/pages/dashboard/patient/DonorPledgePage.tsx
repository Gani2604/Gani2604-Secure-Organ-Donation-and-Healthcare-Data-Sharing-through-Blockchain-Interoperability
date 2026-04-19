import { DonorPledgeForm } from '@/components/patient/DonorPledgeForm'
import { DonorRegistrationForm } from '@/types'
import { useWalletStore } from '@/store/walletStore'
import { useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCircle } from 'lucide-react'
import { apiService } from '@/services/api'
import { SuccessDialog } from '@/components/ui/success-dialog'
import { ethers } from 'ethers'
import { CONTRACT_ADDRESSES, CHAIN_IDS } from '@/utils/constants'

export function DonorPledgePage() {
  const { address, isConnected, connect } = useWalletStore()
  const [submissionStatus, setSubmissionStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [txHash, setTxHash] = useState<string>('')
  const [pledgeId, setPledgeId] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [submittedForm, setSubmittedForm] = useState<DonorRegistrationForm | null>(null)

  const DONOR_REGISTRY_ABI = [
    'function registerDonor(string _name, uint256 _age, uint8 _bloodType, uint8[] _organs, string _medicalHistoryHash)'
  ] as const

  const sha256Hex = async (bytes: ArrayBuffer | Uint8Array): Promise<string> => {
    const buffer = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
    const digest = await crypto.subtle.digest('SHA-256', buffer)
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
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

  const handlePledgeSubmit = async (formData: DonorRegistrationForm) => {
    try {
      setSubmissionStatus('loading')
      setSubmittedForm(formData)
      console.log('📝 Submitting donor pledge:', formData)
      console.log('👤 Patient Address:', address)
      console.log('📊 BLOCKCHAIN TRANSACTION DATA:')
      console.log('================================')
      console.log('   Name:', formData.name)
      console.log('   Age:', formData.age)
      console.log('   Blood Type:', formData.bloodType)
      console.log('   Organs:', formData.organs)
      console.log('   Emergency Contact:', formData.emergencyContact)
      console.log('================================')
      
      // 1) Send blockchain transaction from MetaMask (this triggers the confirmation popup)
      if (!isConnected) {
        const ok = await connect()
        if (!ok) throw new Error('Please connect MetaMask to submit an on-chain donor pledge.')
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

      const bloodEnum = toBloodEnum(formData.bloodType)
      const organEnums = Array.isArray(formData.organs) ? formData.organs.map(toOrganEnum) : []
      if (organEnums.length === 0) throw new Error('Please select at least one organ to donate.')

      // Prefer hashing the uploaded medical history file if present (stable, non-empty)
      let medicalHistoryHash = ''
      if (formData.medicalHistory) {
        const buf = await formData.medicalHistory.arrayBuffer()
        medicalHistoryHash = await sha256Hex(buf)
      } else {
        medicalHistoryHash = await sha256Hex(new TextEncoder().encode('No significant medical history'))
      }

      const donorRegistry = new ethers.Contract(
        CONTRACT_ADDRESSES.DonorRegistry,
        DONOR_REGISTRY_ABI,
        activeSigner
      )

      let metaMaskTxHash = ''
      let metaMaskGasUsed = ''
      try {
        const tx = await donorRegistry.registerDonor(
          formData.name,
          Number(formData.age),
          bloodEnum,
          organEnums,
          medicalHistoryHash
        )

        metaMaskTxHash = tx.hash
        const receipt = await tx.wait()
        metaMaskGasUsed = receipt?.gasUsed ? receipt.gasUsed.toString() : ''
      } catch (err: any) {
        const message = err?.reason || err?.data?.message || err?.message || 'Transaction failed or was rejected in MetaMask.'
        throw new Error(message)
      }

      // 2) Create FormData for backend persistence
      const apiFormData = new FormData()
      apiFormData.append('fullName', formData.name)
      apiFormData.append('age', formData.age.toString())
      apiFormData.append('bloodType', formData.bloodType)
      
      // Handle organs array
      formData.organs.forEach((organ: string) => {
        apiFormData.append('organsToDonate', organ)
      })
      
      apiFormData.append('medicalHistory', 'No significant medical history')
      
      // Handle emergency contact as JSON string
      if (formData.emergencyContact) {
        apiFormData.append('emergencyContact', JSON.stringify(formData.emergencyContact))
      }
      
      apiFormData.append('donorAddress', activeAddress || '')

      // Pass MetaMask tx hash so backend can store without signing
      if (metaMaskTxHash) apiFormData.append('txHash', metaMaskTxHash)
      if (metaMaskGasUsed) apiFormData.append('gasUsed', metaMaskGasUsed)
      
      // Add file if exists
      if (formData.medicalHistory) {
        apiFormData.append('file', formData.medicalHistory)
      }
      
      // Call backend API
      const response = await apiService.createDonorPledge(apiFormData)
      
      if (response.success) {
        setTxHash(response.data.txHash)
        setPledgeId(response.data.pledgeId)
        setSubmissionStatus('success')
        
        console.log('✅ Pledge submitted successfully!')
        console.log('🔗 Transaction Hash:', response.data.txHash)
        console.log('📋 Pledge ID:', response.data.pledgeId)
        console.log('⛽ Gas Used:', response.data.gasUsed)
        console.log('📊 PARAMETERS SENT TO BLOCKCHAIN:')
        console.log('   registerDonor(')
        console.log('     name: "' + formData.name + '",')
        console.log('     age: ' + formData.age + ',')
        console.log('     bloodType: ' + formData.bloodType + ',')
        console.log('     organs: [' + formData.organs.join(', ') + '],')
        console.log('     medicalHistoryHash: <hash>')
        console.log('   )')
        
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
        throw new Error(response.message || 'Failed to submit pledge')
      }
      
    } catch (error: any) {
      console.error('❌ Error submitting pledge:', error)
      setErrorMessage(error.message || 'Unknown error occurred')
      setSubmissionStatus('error')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Donor Pledge Registration</h1>
        <p className="text-gray-600">
          Register as an organ donor and save lives. Your pledge will be securely recorded on the blockchain.
        </p>
      </div>

      {submissionStatus === 'success' && (
        <SuccessDialog
          open
          onOpenChange={(open) => {
            if (!open) setSubmissionStatus('idle')
          }}
          title="Donor Pledge Created"
          message="Your donor pledge was submitted successfully."
          details={[
            ...(submittedForm
              ? [
                  { label: 'Name', value: submittedForm.name },
                  { label: 'Age', value: String(submittedForm.age) },
                  { label: 'Blood Type', value: String(submittedForm.bloodType) },
                  { label: 'Organs', value: submittedForm.organs.join(', ') }
                ]
              : []),
            { label: 'Pledge ID', value: pledgeId, mono: true },
            { label: 'TX Hash', value: txHash, mono: true },
            { label: 'Status', value: 'Pending Admin Approval' }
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
            {errorMessage || 'There was an error submitting your pledge. Please try again.'}
          </AlertDescription>
        </Alert>
      )}

      <DonorPledgeForm 
        onSubmit={handlePledgeSubmit}
      />
    </div>
  )
}
