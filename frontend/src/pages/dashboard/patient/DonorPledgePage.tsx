import { DonorPledgeForm } from '@/components/patient/DonorPledgeForm'
import { DonorRegistrationForm } from '@/types'
import { useWalletStore } from '@/store/walletStore'
import { useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { CheckCircle2, AlertCircle } from 'lucide-react'
import { apiService } from '@/services/api'

export function DonorPledgePage() {
  const { address } = useWalletStore()
  const [submissionStatus, setSubmissionStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [txHash, setTxHash] = useState<string>('')
  const [pledgeId, setPledgeId] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string>('')

  const handlePledgeSubmit = async (formData: DonorRegistrationForm) => {
    try {
      setSubmissionStatus('loading')
      console.log('📝 Submitting donor pledge:', formData)
      console.log('👤 Patient Address:', address)
      
      // Create FormData for file upload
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
      
      apiFormData.append('donorAddress', address || '')
      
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
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <AlertDescription className="text-green-800">
            <strong>Pledge Submitted Successfully!</strong>
            <br />
            Your donor pledge has been recorded on the blockchain.
            <br />
            <span className="text-sm">
              Pledge ID: <code className="bg-green-100 px-2 py-1 rounded">{pledgeId}</code>
            </span>
            <br />
            <span className="text-sm">
              Transaction Hash: <code className="bg-green-100 px-2 py-1 rounded">{txHash}</code>
            </span>
            <br />
            <span className="text-sm text-green-700 mt-2 block">
              Status: Pending Admin Approval
            </span>
          </AlertDescription>
        </Alert>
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
