import { useEffect, useState } from 'react'
import { EHRUpload } from '@/components/patient/EHRUpload'
import { useWalletStore } from '@/store/walletStore'
import { apiService } from '@/services/api'
import type { EHRRecord } from '@/types'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCircle } from 'lucide-react'
import { SuccessDialog } from '@/components/ui/success-dialog'
import { ethers } from 'ethers'
import { CONTRACT_ADDRESSES, CHAIN_IDS } from '@/utils/constants'

export function EHRPage() {
  const { address, isConnected, connect } = useWalletStore()
  const [records, setRecords] = useState<EHRRecord[]>([])
  const [submissionStatus, setSubmissionStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [txHash, setTxHash] = useState<string>('')
  const [txDetails, setTxDetails] = useState<any>(null)
  const [errorMessage, setErrorMessage] = useState<string>('')

  const EHR_REGISTRY_ABI = [
    'function uploadEHR(address _patientAddress, string _dataHash, string _recordType)'
  ] as const

  const handleEHRUpload = async (data: any) => {
    try {
      if (!address) throw new Error('Wallet not connected')

      if (!isConnected) {
        const ok = await connect()
        if (!ok) throw new Error('Please connect MetaMask to upload on-chain EHR.')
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

      setSubmissionStatus('idle')
      setTxHash('')
      setTxDetails(null)

      const form = new FormData()
      form.append('patientAddress', activeAddress)
      form.append('recordType', data.recordType)
      form.append('description', data.description || '')
      // For now, use patient address as doctorAddress placeholder
      form.append('doctorAddress', activeAddress)
      form.append('file', data.file)

      // Tell backend to skip server-side anchoring. We'll anchor via MetaMask using the fileHash it returns.
      form.append('skipAnchor', 'true')

      console.log('📤 Uploading EHR...')
      const res = await apiService.uploadMedicalRecord(form)
      
      console.log('✅ Upload response:', res)
      
      const recordId = res?.data?.recordId
      const fileHash = res?.data?.fileHash
      if (!recordId || !fileHash) {
        throw new Error('Upload succeeded but did not return recordId/fileHash.')
      }

      // Anchor on-chain via MetaMask
      const ehrRegistry = new ethers.Contract(
        CONTRACT_ADDRESSES.EHRRegistry,
        EHR_REGISTRY_ABI,
        activeSigner
      )

      let metaMaskTxHash = ''
      try {
        const tx = await ehrRegistry.uploadEHR(activeAddress, fileHash, data.recordType)
        metaMaskTxHash = tx.hash
        await tx.wait()
      } catch (err: any) {
        const message = err?.reason || err?.data?.message || err?.message || 'Transaction failed or was rejected in MetaMask.'
        throw new Error(message)
      }

      // Attach txHash back to backend record
      await apiService.attachEhrTxHash(recordId, metaMaskTxHash)
      setTxHash(metaMaskTxHash)
      console.log('🔗 Transaction Hash:', metaMaskTxHash)

      // Fetch and show tx details
      try {
        const details = await apiService.getTransactionDetails(metaMaskTxHash)
        console.log('📊 Transaction Details:', details)
        setTxDetails(details?.data)
        setSubmissionStatus('success')
      } catch (err) {
        console.warn('Could not fetch tx details:', err)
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
        <SuccessDialog
          open
          onOpenChange={(open) => {
            if (!open) setSubmissionStatus('idle')
          }}
          title="EHR Uploaded"
          message="Your medical record was uploaded successfully."
          details={[
            ...(txHash ? [{ label: 'TX Hash', value: txHash, mono: true }] : []),
            ...(txDetails
              ? [
                  { label: 'Contract', value: String(txDetails.contractName || 'EHRRegistry') },
                  { label: 'Function', value: String(txDetails.functionName || 'uploadEHR') }
                ]
              : [])
          ]}
          ganacheText="For more details view in Ganache."
        />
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
