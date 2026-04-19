import { useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { useWallet } from '@/hooks/useWallet'
import { EHRUploadForm, EHRRecord } from '@/types'
import { apiService } from '@/services/api'

interface EHRUploadProps {
  onUpload: (data: EHRUploadForm) => void
  records: EHRRecord[]
}

export function EHRUpload({ onUpload, records }: EHRUploadProps) {
  const { address } = useWallet()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragActive, setIsDragActive] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [selectedRecord, setSelectedRecord] = useState<EHRRecord | null>(null)
  const [showShareModal, setShowShareModal] = useState(false)
  const [doctorAddress, setDoctorAddress] = useState('')
  const [actionError, setActionError] = useState<string>('')
  const [formData, setFormData] = useState<EHRUploadForm>({
    recordType: '',
    description: '',
    file: null
  })

  const handleViewRecord = async (record: EHRRecord) => {
    try {
      console.log('📄 Viewing record:', record.recordId)
      setActionError('')

      const result = await apiService.getMedicalRecord(record.recordId, true)
      if (!result || typeof result !== 'object' || !('blob' in result)) {
        throw new Error('Failed to download medical record')
      }

      const { blob, filename } = result as { blob: Blob; filename: string }
      const fileUrl = URL.createObjectURL(blob)

      const opened = window.open(fileUrl, '_blank', 'noopener,noreferrer')
      if (!opened) {
        // Popup blocked - fall back to download
        const a = document.createElement('a')
        a.href = fileUrl
        a.download = filename || 'medical_record'
        document.body.appendChild(a)
        a.click()
        a.remove()
      }

      // Revoke after a short delay so the new tab has time to load the blob
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 30_000)
    } catch (error) {
      console.error('❌ Error viewing record:', error)
      setActionError('Failed to open medical record. Please try again.')
    }
  }

  const handleShareRecord = (record: EHRRecord) => {
    setSelectedRecord(record)
    setShowShareModal(true)
  }

  const handleShareSubmit = async () => {
    if (!selectedRecord || !doctorAddress) return
    
    try {
      console.log('🔗 Sharing record with doctor:', doctorAddress)
      setActionError('')
      
      // Call backend to grant consent
      await apiService.grantMedicalRecordConsent({
        patientAddress: address || '',
        granteeAddress: doctorAddress,
        recordIds: [selectedRecord.id]
      })

      // Keep existing simple UX for now (no browser alert)
      setActionError(`Access granted. Record shared with ${doctorAddress}.`)
      
      setShowShareModal(false)
      setDoctorAddress('')
      setSelectedRecord(null)
    } catch (error) {
      console.error('❌ Error sharing record:', error)
      setActionError('Failed to share record. Please try again.')
    }
  }

  const handleInputChange = (field: keyof EHRUploadForm, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleFileSelect = (file: File) => {
    setFormData(prev => ({ ...prev, file }))
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragActive(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragActive(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragActive(false)
    
    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      handleFileSelect(files[0])
    }
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleFileSelect(file)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.file || !address) return
    
    setIsUploading(true)
    try {
      await onUpload(formData)
      console.log('✅ EHR upload submitted successfully')
      
      // Reset form
      setFormData({
        recordType: '',
        description: '',
        file: null
      })
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    } catch (error) {
      console.error('❌ Failed to upload EHR:', error)
      // Parent component will handle error display
    } finally {
      setIsUploading(false)
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  return (
    <div className="space-y-6">
      {actionError && (
        <div className="p-3 rounded-md border border-gray-200 bg-gray-50 text-sm text-gray-700">
          {actionError}
        </div>
      )}
      {/* Upload Form */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-purple-600 flex items-center">
            📋 Upload Health Records
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Record Type *</label>
                <Input
                  type="text"
                  value={formData.recordType}
                  onChange={(e) => handleInputChange('recordType', e.target.value)}
                  required
                  placeholder="e.g., Lab Results, X-Ray, Medical Report"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Patient</label>
                <Input
                  type="text"
                  value={address?.slice(0, 10) + '...' + address?.slice(-8) || ''}
                  disabled
                  className="bg-gray-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Description</label>
              <Textarea
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                placeholder="Describe the medical record content..."
                className="min-h-[80px]"
              />
            </div>

            {/* Drag and Drop Upload Area */}
            <div>
              <label className="block text-sm font-medium mb-2">Medical File *</label>
              <div
                className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                  isDragActive
                    ? 'border-purple-500 bg-purple-50'
                    : 'border-gray-300 hover:border-gray-400'
                }`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                {formData.file ? (
                  <div className="space-y-2">
                    <div className="text-green-600 text-lg">✅ File Selected</div>
                    <div className="text-sm font-medium">{formData.file.name}</div>
                    <div className="text-xs text-gray-500">
                      {formatFileSize(formData.file.size)}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setFormData(prev => ({ ...prev, file: null }))
                        if (fileInputRef.current) {
                          fileInputRef.current.value = ''
                        }
                      }}
                    >
                      Remove File
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-4xl text-gray-400">📄</div>
                    <div className="text-lg font-medium">Drop your file here</div>
                    <div className="text-sm text-gray-500">
                      or click to browse files
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Choose File
                    </Button>
                  </div>
                )}
                
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileInputChange}
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.txt"
                  className="hidden"
                />
              </div>
              
              <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
                <Badge variant="info">🔒 AES Encryption</Badge>
                <Badge variant="success">⛓️ Blockchain Anchored</Badge>
              </div>
            </div>

            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
              <h3 className="font-medium text-purple-900 mb-2">Security Information</h3>
              <div className="space-y-1 text-sm text-purple-800">
                <p>• Files are encrypted with AES-256 before storage</p>
                <p>• Only the file hash is stored on blockchain for integrity</p>
                <p>• You control access permissions to your records</p>
                <p>• Supported formats: PDF, Images, Documents (Max: 10MB)</p>
              </div>
            </div>

            <Button 
              type="submit" 
              disabled={isUploading || !formData.file || !formData.recordType.trim()}
              className="w-full bg-purple-600 hover:bg-purple-700"
            >
              {isUploading ? 'Encrypting & Uploading...' : 'Upload Health Record'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Uploaded Records List */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-purple-600 flex items-center">
            📚 My Health Records ({records.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {records.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No health records uploaded yet
            </div>
          ) : (
            <div className="space-y-3">
              {records.map(record => (
                <div
                  key={record.id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium">{record.recordType}</span>
                      <Badge variant={record.isActive ? "success" : "default"}>
                        {record.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <div className="text-sm text-gray-600">
                      Uploaded: {new Date(record.createdAt).toLocaleDateString()}
                    </div>
                    <div className="text-xs text-gray-500 font-mono">
                      Hash: {record.recordHash.slice(0, 16)}...
                    </div>
                  </div>
                  
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handleViewRecord(record)}
                    >
                      👁️ View
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handleShareRecord(record)}
                    >
                      🔗 Share
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Share Modal */}
      {showShareModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex justify-between items-center">
                <span>🔗 Share Medical Record</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowShareModal(false)
                    setDoctorAddress('')
                    setSelectedRecord(null)
                  }}
                >
                  ✕
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Record: <strong>{selectedRecord?.recordType}</strong>
                </label>
                <p className="text-xs text-gray-500">
                  Uploaded: {selectedRecord && new Date(selectedRecord.createdAt).toLocaleDateString()}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Doctor Wallet Address *</label>
                <Input
                  type="text"
                  value={doctorAddress}
                  onChange={(e) => setDoctorAddress(e.target.value)}
                  placeholder="0x..."
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Enter the wallet address of the doctor you want to grant access to
                </p>
              </div>

              <Button 
                onClick={handleShareSubmit}
                disabled={!doctorAddress}
                className="w-full"
              >
                Grant Access
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}