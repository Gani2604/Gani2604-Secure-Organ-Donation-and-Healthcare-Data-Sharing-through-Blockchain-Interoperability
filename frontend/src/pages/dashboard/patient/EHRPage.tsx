import { useEffect, useState } from 'react'
import { EHRUpload } from '@/components/patient/EHRUpload'
import { useWalletStore } from '@/store/walletStore'
import { apiService } from '@/services/api'
import type { EHRRecord } from '@/types'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { CheckCircle2, AlertCircle } from 'lucide-react'

export function EHRPage() {
  const { address } = useWalletStore()
  const [records, setRecords] = useState<EHRRecord[]>([])
  const [submissionStatus, setSubmissionStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [txHash, setTxHash] = useState<string>('')
  const [txDetails, setTxDetails] = useState<any>(null)
  const [errorMessage, setErrorMessage] = useState<string>('')

  const handleEHRUpload = async (data: any) => {
    try {
      if (!address) throw new Error('Wallet not connected')

      setSubmissionStatus('idle')
      setTxHash('')
      setTxDetails(null)

      const form = new FormData()
      form.append('patientAddress', address)
      form.append('recordType', data.recordType)
      form.append('description', data.description || '')
      // For now, use patient address as doctorAddress placeholder
      form.append('doctorAddress', address)
      form.append('file', data.file)

      console.log('📤 Uploading EHR...')
      const res = await apiService.uploadMedicalRecord(form)
      
      console.log('✅ Upload response:', res)
      
      const txHashValue = res?.data?.txHash
      if (txHashValue) {
        setTxHash(txHashValue)
        console.log('🔗 Transaction Hash:', txHashValue)
        
        // Fetch and show tx details
        try {
          const details = await apiService.getTransactionDetails(txHashValue)
          console.log('📊 Transaction Details:', details)
          setTxDetails(details?.data)
          setSubmissionStatus('success')
        } catch (err) {
          console.warn('Could not fetch tx details:', err)
          setSubmissionStatus('success')
        }
      } else {
        console.log('✅ EHR uploaded (no tx hash returned)')
        setSubmissionStatus('success')
      }

      // Refresh records list
      await loadRecords()
    } catch (error: any) {
      console.error('❌ Error uploading EHR:', error)
      setErrorMessage(error.message || 'Failed to upload EHR')
      setSubmissionStatus('error')
      throw error
    }
  }

  const loadRecords = async () => {
    if (!address) return
    const res = await apiService.getMedicalRecords(address)
    const items: any[] = res?.data || []
    const mapped: EHRRecord[] = items.map((r: any) => ({
      id: String(r.id),
      recordId: r.recordId,
      patientAddress: r.patientAddress,
      doctorAddress: r.doctorAddress,
      recordHash: r.fileHash,
      encryptedData: r.encryptedFile,
      recordType: r.recordType,
      isActive: true,
      createdAt: r.uploadedAt,
      accessLog: []
    }))
    setRecords(mapped)
  }

  useEffect(() => {
    loadRecords()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Medical Records (EHR)</h1>
        <p className="text-gray-600">
          Upload and manage your encrypted medical records on the blockchain.
        </p>
      </div>

      {submissionStatus === 'success' && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <AlertDescription className="text-green-800">
            <strong>EHR Uploaded Successfully!</strong>
            <br />
            {txHash && (
              <>
                <span className="text-sm">
                  Transaction Hash: <code className="bg-green-100 px-2 py-1 rounded text-xs">{txHash}</code>
                </span>
                <br />
              </>
            )}
            {txDetails && (
              <>
                <span className="text-sm">
                  Contract: <code className="bg-green-100 px-2 py-1 rounded">{txDetails.contractName || 'EHRRegistry'}</code>
                </span>
                <br />
                <span className="text-sm">
                  Function: <code className="bg-green-100 px-2 py-1 rounded">{txDetails.functionName || 'uploadEHR'}</code>
                </span>
                <br />
              </>
            )}
            <span className="text-sm text-green-700 mt-2 block">
              Your medical record has been securely encrypted and stored on the blockchain.
            </span>
          </AlertDescription>
        </Alert>
      )}

      {submissionStatus === 'error' && (
        <Alert className="bg-red-50 border-red-200">
          <AlertCircle className="h-5 w-5 text-red-600" />
          <AlertDescription className="text-red-800">
            <strong>Upload Failed</strong>
            <br />
            {errorMessage || 'There was an error uploading your medical record. Please try again.'}
          </AlertDescription>
        </Alert>
      )}

      <EHRUpload onUpload={handleEHRUpload} records={records} />
    </div>
  )
}
