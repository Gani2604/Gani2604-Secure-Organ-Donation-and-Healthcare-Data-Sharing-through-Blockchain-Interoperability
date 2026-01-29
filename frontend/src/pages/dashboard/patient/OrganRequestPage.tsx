import { OrganRequestForm } from '@/components/patient/OrganRequestForm'
import { OrganRequestForm as OrganRequestFormType } from '@/types'
import { useWalletStore } from '@/store/walletStore'
import { useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { CheckCircle2, AlertCircle } from 'lucide-react'
import { apiService } from '@/services/api'

export function OrganRequestPage() {
  const { address } = useWalletStore()
  const [submissionStatus, setSubmissionStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [requestId, setRequestId] = useState<string>('')
  const [txHash, setTxHash] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string>('')

  const handleRequestSubmit = async (formData: OrganRequestFormType) => {
    try {
      setSubmissionStatus('loading')
      console.log('📝 Submitting organ request:', formData)
      
      // Create FormData for file upload
      const apiFormData = new FormData()
      apiFormData.append('organType', formData.organType)
      apiFormData.append('urgency', formData.urgencyLevel.toString())
      apiFormData.append('bloodType', 'O+') // You may need to get this from user profile
      apiFormData.append('medicalCondition', formData.medicalNotes)
      apiFormData.append('hospitalName', 'City Hospital') // You may need to add this to the form
      apiFormData.append('patientAddress', address || '')
      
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
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <AlertDescription className="text-green-800">
            <strong>Request Submitted Successfully!</strong>
            <br />
            Request ID: <code className="bg-green-100 px-2 py-1 rounded">{requestId}</code>
            <br />
            Transaction Hash: <code className="bg-green-100 px-2 py-1 rounded text-xs">{txHash}</code>
            <br />
            <span className="text-sm text-green-700 mt-2 block">
              Status: Pending - We'll notify you when a matching donor is found.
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
            {errorMessage || 'There was an error submitting your request. Please try again.'}
          </AlertDescription>
        </Alert>
      )}

      <OrganRequestForm onSubmit={handleRequestSubmit} />
    </div>
  )
}
