import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import axios from '@/lib/axios'
import toast from 'react-hot-toast'
import { Send, CheckCircle, Clock, Building2, Shield, Search, FileText, RefreshCw, Upload } from 'lucide-react'

interface Hospital {
  hospitalId: string
  name: string
  location: {
    city: string
    state: string
  }
}

interface InterHospitalRequest {
  _id: string
  requestId: string
  requestingHospital: {
    hospitalId: string
    name: string
  }
  donorHospital: {
    hospitalId: string
    name: string
  }
  requestType: 'organ' | 'ehr' | 'emergency'
  organType: string
  urgencyLevel: string
  medicalJustification: string
  requestDetails: {
    organType: string
    bloodType: string
    condition: string
    additionalInfo: string
    patientId?: string
    patientName?: string
    patientAge?: number
  }
  sharedData?: {
    encryptedPayload: string
    encryptionMethod?: string
    sharedAt?: string
  }
  status: 'PENDING' | 'PENDING_FILES' | 'APPROVED' | 'REJECTED'
  requestTimestamp: string
  zkpProof?: {
    proof: string
    publicSignals: string[]
    verificationKey: string
    proofType: string
  }
  donorProofVerified: boolean
  recipientProofVerified: boolean
  approval?: {
    approved: boolean
    approvedBy: string
    approvalTimestamp: string
    remarks: string
  }
}

interface EHRSharedDataResponse {
  requestId: string
  requestType: 'ehr'
  sharedData?: {
    encryptedPayload: string
    encryptionMethod?: string
    sharedAt?: string
  }
  patientInfo?: {
    patientId?: string
    patientName?: string
    patientAge?: number
    condition?: string
  }
}

interface SharedData {
  requestId: string
  organType: string
  compatibilityInfo: {
    eligible: boolean
    compatibilityScore: number
    bloodCompatible: boolean
  }
  availability: {
    status: string
    estimatedWindow: string
    surgeryScheduling: string
  }
  hospitalContact: {
    hospitalId: string
    hospitalName: string
    coordinatorEmail: string
    coordinatorPhone: string
  }
}

export function InterHospitalRequestsZKP() {
  const [hospitals, setHospitals] = useState<Hospital[]>([])
  const [incomingRequests, setIncomingRequests] = useState<InterHospitalRequest[]>([])
  const [outgoingRequests, setOutgoingRequests] = useState<InterHospitalRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState<string | null>(null)
  const [showRequestForm, setShowRequestForm] = useState(false)
  const [showDetailsDialog, setShowDetailsDialog] = useState(false)
  const [showFileUploadDialog, setShowFileUploadDialog] = useState(false)
  const [showZkpProofDialog, setShowZkpProofDialog] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<InterHospitalRequest | null>(null)
  const [selectedProofRequest, setSelectedProofRequest] = useState<InterHospitalRequest | null>(null)
  const [sharedData, setSharedData] = useState<SharedData | EHRSharedDataResponse | null>(null)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])

  const parseZkpProof = (proofBase64?: string) => {
    if (!proofBase64) return null
    try {
      const decoded = atob(proofBase64)
      return JSON.parse(decoded)
    } catch {
      return null
    }
  }

  const buildDerivedSignals = (request: InterHospitalRequest) => {
    const base = request.zkpProof?.publicSignals || []
    const details = request.requestDetails || ({} as any)
    const extras = [
      `ORGAN:${(details.organType || request.organType || 'UNKNOWN').toString().toUpperCase()}`,
      `BLOOD:${(details.bloodType || 'UNKNOWN').toString().toUpperCase()}`,
      `URGENCY:${(request.urgencyLevel || 'MEDIUM').toString().toUpperCase()}`,
      `REQUEST_TYPE:${(request.requestType || 'organ').toString().toUpperCase()}`,
    ]

    const normalized = new Set<string>()
    ;[...base, ...extras].forEach((item) => {
      if (typeof item === 'string' && item.trim()) normalized.add(item.trim())
    })
    return Array.from(normalized)
  }

  const openZkpProofDialog = async (request: InterHospitalRequest) => {
    try {
      let requestForDialog = request

      // If proof blob is missing on list row, fetch latest from API to avoid stale UI rows.
      if (!requestForDialog.zkpProof?.proof) {
        const [outgoingRes, incomingRes] = await Promise.all([
          axios.get(`/api/inter-hospital/outgoing-requests/${viewAsHospital}`),
          axios.get(`/api/inter-hospital/incoming-requests/${viewAsHospital}`),
        ])

        const merged = [
          ...(outgoingRes.data?.requests || []),
          ...(incomingRes.data?.requests || []),
        ]

        const found = merged.find((r: any) => r.requestId === request.requestId)
        if (found) {
          requestForDialog = found as InterHospitalRequest
        }
      }

      if (!requestForDialog.zkpProof && !requestForDialog.donorProofVerified && !requestForDialog.recipientProofVerified) {
        toast.error('ZKP proof not available for this request yet')
        return
      }

      setSelectedProofRequest(requestForDialog)
      setShowZkpProofDialog(true)
    } catch (error: any) {
      console.error('Error loading proof details:', error)
      toast.error('Failed to load proof details')
    }
  }

  const handleCopyProof = async (proofBase64?: string) => {
    if (!proofBase64) return
    try {
      await navigator.clipboard.writeText(proofBase64)
      toast.success('Proof copied to clipboard')
    } catch {
      toast.error('Failed to copy proof')
    }
  }

  const readFileAsBase64 = (file: File) => {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const result = String(reader.result || '')
        const commaIndex = result.indexOf(',')
        resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result)
      }
      reader.onerror = () => reject(reader.error || new Error('Failed to read file'))
      reader.readAsDataURL(file)
    })
  }

  const openSharedEHRFile = async (requestId: string, fileIndex: number) => {
    try {
      const response = await axios.get(`/api/inter-hospital/ehr-file/${requestId}/${fileIndex}`, {
        responseType: 'blob'
      })

      const blob = response.data as Blob
      const contentDisposition = response.headers?.['content-disposition'] as string | undefined
      const filenameMatch = contentDisposition?.match(/filename="?(.+?)"?$/)
      const filename = filenameMatch?.[1] || `ehr-file-${fileIndex}`
      const fileUrl = URL.createObjectURL(blob)

      const opened = window.open(fileUrl, '_blank', 'noopener,noreferrer')
      if (!opened) {
        const a = document.createElement('a')
        a.href = fileUrl
        a.download = filename
        document.body.appendChild(a)
        a.click()
        a.remove()
      }

      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 30_000)
    } catch (error: any) {
      console.error('Error opening shared EHR file:', error)
      toast.error(error.response?.data?.message || 'Failed to open shared file')
    }
  }
  
  // Hospital perspective switcher
  const [viewAsHospital, setViewAsHospital] = useState<string>('HOSP001')
  
  const [newRequest, setNewRequest] = useState({
    targetHospitalId: '',
    requestType: 'organ' as 'organ' | 'ehr' | 'emergency',
    organType: 'KIDNEY',
    bloodType: 'O+',
    urgencyLevel: 'high',
    condition: '',
    patientId: '',
    patientName: '',
    patientAge: '',
    medicalJustification: '',
    additionalInfo: ''
  })

  const [approvalForm, setApprovalForm] = useState({
    approvedBy: 'Dr. Admin',
    notes: ''
  })

  useEffect(() => {
    fetchData()
  }, [viewAsHospital])

  const fetchData = async () => {
    try {
      setLoading(true)
      
      // Fetch available hospitals
      const hospitalsRes = await axios.get('/api/inter-hospital/hospitals')
      setHospitals(hospitalsRes.data.hospitals || [])
      
      // Fetch incoming requests (requests TO current hospital)
      const incomingRes = await axios.get(`/api/inter-hospital/incoming-requests/${viewAsHospital}`)
      setIncomingRequests(incomingRes.data.requests || [])
      
      // Fetch outgoing requests (requests FROM current hospital)
      const outgoingRes = await axios.get(`/api/inter-hospital/outgoing-requests/${viewAsHospital}`)
      setOutgoingRequests(outgoingRes.data.requests || [])
      
    } catch (error: any) {
      console.error('Error fetching data:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch data')
    } finally {
      setLoading(false)
    }
  }

  const handleSendRequest = async () => {
    try {
      if (!newRequest.targetHospitalId) {
        toast.error('Please select a target hospital')
        return
      }

      // Validate EHR-specific fields
      if (newRequest.requestType === 'ehr') {
        if (!newRequest.patientId || !newRequest.patientName || !newRequest.patientAge) {
          toast.error('Please fill in all patient details (ID, Name, Age) for EHR requests')
          return
        }
      }

      setProcessing('sending')
      
      const payload = {
        requestingHospitalId: viewAsHospital,
        targetHospitalId: newRequest.targetHospitalId,
        requestType: newRequest.requestType,
        criteria: {
          organType: newRequest.organType,
          bloodType: newRequest.bloodType,
          urgencyLevel: newRequest.urgencyLevel,
          condition: newRequest.condition,
          patientId: newRequest.patientId,
          patientName: newRequest.patientName,
          patientAge: newRequest.patientAge ? parseInt(newRequest.patientAge) : undefined,
          medicalJustification: newRequest.medicalJustification,
          additionalInfo: newRequest.additionalInfo
        }
      }

      console.log('📤 Sending request:', payload)

      await axios.post('/api/inter-hospital/send-request', payload)
      
      toast.success(`✅ Request sent to ${hospitals.find(h => h.hospitalId === newRequest.targetHospitalId)?.name}`)
      
      // Reset form
      setNewRequest({
        targetHospitalId: '',
        requestType: 'organ',
        organType: 'KIDNEY',
        bloodType: 'O+',
        urgencyLevel: 'high',
        condition: '',
        patientId: '',
        patientName: '',
        patientAge: '',
        medicalJustification: '',
        additionalInfo: ''
      })
      setShowRequestForm(false)
      
      // Refresh data
      await fetchData()
      
    } catch (error: any) {
      console.error('Error sending request:', error)
      toast.error(error.response?.data?.message || 'Failed to send request')
    } finally {
      setProcessing(null)
    }
  }

  const handleProcessRequest = async (requestId: string) => {
    try {
      setProcessing(requestId)
      
      console.log(`🔍 Processing request ${requestId}...`)
      
      const response = await axios.post(`/api/inter-hospital/process-request/${requestId}`)
      
      const result = response.data
      
      // Check if it's an EHR request
      if (result.status === 'PENDING_FILES') {
        toast.success('📁 EHR request ready for file upload!', {
          duration: 3000,
          icon: '📄'
        })
      } else if (result.eligibilityResult === 'ELIGIBLE') {
        toast.success('✅ ZKP Proof Generated: Eligible donor found!', {
          duration: 4000,
          icon: '🎉'
        })
      } else {
        toast.error('❌ No eligible donor found', {
          duration: 4000
        })
      }
      
      console.log('✅ Processing result:', result)
      
      // Refresh data
      await fetchData()
      
    } catch (error: any) {
      console.error('Error processing request:', error)
      toast.error(error.response?.data?.message || 'Failed to process request')
    } finally {
      setProcessing(null)
    }
  }

  const handleVerifyProof = async (requestId: string) => {
    try {
      setProcessing(requestId)
      
      console.log(`🔐 Verifying ZKP proof for ${requestId}...`)
      
      const response = await axios.post(`/api/inter-hospital/verify-proof/${requestId}`)
      
      if (response.data.verified) {
        toast.success('✅ ZKP Proof Verified: Donor is eligible!', {
          duration: 4000,
          icon: '✔️'
        })
      } else {
        toast.error('❌ Proof verification failed', {
          duration: 4000
        })
      }
      
      console.log('✅ Verification result:', response.data)
      
      // Refresh data
      await fetchData()
      
    } catch (error: any) {
      console.error('Error verifying proof:', error)
      toast.error(error.response?.data?.message || 'Failed to verify proof')
    } finally {
      setProcessing(null)
    }
  }

  const handleApproveMatch = async (requestId: string) => {
    try {
      setProcessing(requestId)
      
      const response = await axios.post(`/api/inter-hospital/approve-match/${requestId}`, {
        approvedBy: approvalForm.approvedBy,
        notes: approvalForm.notes
      })
      
      toast.success('✅ Match approved successfully!', {
        duration: 4000,
        icon: '👍'
      })
      
      console.log('✅ Approval result:', response.data)
      
      // Refresh data
      await fetchData()
      
      // Close dialog
      setShowDetailsDialog(false)
      setApprovalForm({ approvedBy: 'Dr. Admin', notes: '' })
      
    } catch (error: any) {
      console.error('Error approving match:', error)
      toast.error(error.response?.data?.message || 'Failed to approve match')
    } finally {
      setProcessing(null)
    }
  }

  const handleViewSharedData = async (requestId: string) => {
    try {
      setProcessing(requestId)
      
      const response = await axios.get(`/api/inter-hospital/shared-data/${requestId}`)
      
      const data = response.data.data
      
      // Find the request to attach it
      const request = incomingRequests.find(r => r.requestId === requestId) || outgoingRequests.find(r => r.requestId === requestId)
      
      // If it's an EHR request, merge the response data with the request
      if (data.requestType === 'ehr' && request) {
        setSelectedRequest({
          ...request,
          sharedData: data.sharedData
        } as any)
      } else {
        setSelectedRequest(request || null)
      }
      
      setSharedData(data)
      
      toast.success('📋 Data retrieved successfully', {
        duration: 3000
      })
      
    } catch (error: any) {
      console.error('Error fetching shared data:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch shared data')
    } finally {
      setProcessing(null)
    }
  }

  const handleFileUpload = async () => {
    try {
      if (!selectedRequest || selectedFiles.length === 0) {
        toast.error('Please select at least one file')
        return
      }

      // Keep payload within backend JSON limits (base64 increases size)
      const maxPerFileBytes = 4 * 1024 * 1024 // 4MB
      const totalBytes = selectedFiles.reduce((sum, f) => sum + f.size, 0)
      const maxTotalBytes = 8 * 1024 * 1024 // 8MB

      const tooLarge = selectedFiles.find(f => f.size > maxPerFileBytes)
      if (tooLarge) {
        toast.error(`File too large: ${tooLarge.name}. Max 4MB per file.`)
        return
      }
      if (totalBytes > maxTotalBytes) {
        toast.error('Total selected files too large. Max 8MB total.')
        return
      }

      setProcessing(selectedRequest.requestId)

      // Read file content (base64) so the other hospital can open it
      const fileMetadata = await Promise.all(
        selectedFiles.map(async (file) => ({
          name: file.name,
          size: file.size,
          type: file.type,
          contentBase64: await readFileAsBase64(file)
        }))
      )

      const payload = {
        files: fileMetadata,
        ehrData: {
          patientId: selectedRequest.requestDetails?.patientId,
          patientName: selectedRequest.requestDetails?.patientName,
          patientAge: selectedRequest.requestDetails?.patientAge,
          condition: selectedRequest.requestDetails?.condition
        }
      }

      console.log('📁 Uploading EHR files:', payload)

      await axios.post(
        `/api/inter-hospital/attach-ehr-files/${selectedRequest.requestId}`,
        payload
      )

      toast.success(`✅ ${selectedFiles.length} file(s) uploaded successfully`)

      // Reset and close dialog
      setSelectedFiles([])
      setShowFileUploadDialog(false)
      setSelectedRequest(null)

      // Refresh requests
      await fetchData()

    } catch (error: any) {
      console.error('Error uploading files:', error)
      toast.error(error.response?.data?.message || 'Failed to upload files')
    } finally {
      setProcessing(null)
    }
  }

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { variant: 'default' | 'secondary' | 'success' | 'destructive', label: string }> = {
      'PENDING': { variant: 'secondary', label: '⏳ Pending' },
      'PENDING_FILES': { variant: 'secondary', label: '📁 Awaiting Files' },
      'APPROVED': { variant: 'success', label: '✅ Approved' },
      'REJECTED': { variant: 'destructive', label: '❌ Rejected' }
    }
    
    const config = statusMap[status] || { variant: 'default', label: status }
    return <Badge variant={config.variant}>{config.label}</Badge>
  }

  const getAvailableHospitals = () => {
    return hospitals.filter(h => h.hospitalId !== viewAsHospital)
  }

  const organTypes = [
    'KIDNEY', 'LIVER', 'HEART', 'LUNG', 'PANCREAS', 'INTESTINE', 
    'CORNEA', 'SKIN', 'BONE', 'HEART_VALVE', 'BLOOD_VESSEL'
  ]

  const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
          <p className="text-gray-600">Loading inter-hospital requests...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Hospital Perspective Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Select Hospital Perspective
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-center">
            <Label>Viewing as:</Label>
            <Select value={viewAsHospital} onValueChange={setViewAsHospital}>
              <SelectTrigger className="w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {hospitals.map(hospital => (
                  <SelectItem key={hospital.hospitalId} value={hospital.hospitalId}>
                    {hospital.name} ({hospital.hospitalId})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Badge variant="outline">
              {hospitals.find(h => h.hospitalId === viewAsHospital)?.location.city}, {hospitals.find(h => h.hospitalId === viewAsHospital)?.location.state}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Send New Request */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Send className="h-5 w-5" />
              Send Organ/EHR Request
            </span>
            <Button onClick={() => setShowRequestForm(true)}>
              + New Request
            </Button>
          </CardTitle>
        </CardHeader>
      </Card>

      {/* Incoming Requests (Requests TO this hospital) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-orange-600" />
            Incoming Requests ({incomingRequests.length})
            <Badge variant="secondary">Requests to {viewAsHospital}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {incomingRequests.length === 0 ? (
            <p className="text-center text-gray-500 py-8">No incoming requests</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request ID</TableHead>
                  <TableHead>From Hospital</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Organ</TableHead>
                  <TableHead>Blood Type</TableHead>
                  <TableHead>Urgency</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {incomingRequests.map(request => (
                  <TableRow key={request._id}>
                    <TableCell className="font-mono text-xs">
                      {request.requestId.substring(0, 16)}...
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-semibold">{request.requestingHospital.name}</span>
                        <span className="text-xs text-gray-500">{request.requestingHospital.hospitalId}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                    <Badge variant="outline">{request.requestType?.toUpperCase() || 'ORGAN'}</Badge>
                  </TableCell>
                  <TableCell>{request.requestDetails?.organType || request.organType || 'N/A'}</TableCell>
                    <TableCell>{request.requestDetails?.bloodType || 'N/A'}</TableCell>
                    <TableCell>
                      <Badge variant={
                        request.urgencyLevel === 'critical' ? 'destructive' :
                        request.urgencyLevel === 'high' ? 'default' : 'secondary'
                      }>
                        {request.urgencyLevel?.toUpperCase() || 'MEDIUM'}
                      </Badge>
                    </TableCell>
                    <TableCell>{getStatusBadge(request.status)}</TableCell>
                    <TableCell className="text-xs">
                      {new Date(request.requestTimestamp).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      {request.status === 'PENDING' && (
                        <>
                          {request.requestType === 'ehr' ? (
                            <Button
                              size="sm"
                              onClick={() => handleProcessRequest(request.requestId)}
                              disabled={processing === request.requestId}
                            >
                              {processing === request.requestId ? (
                                <>
                                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                                  Processing...
                                </>
                              ) : (
                                <>
                                  <FileText className="h-4 w-4 mr-2" />
                                  Process EHR Request
                                </>
                              )}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              onClick={() => handleProcessRequest(request.requestId)}
                              disabled={processing === request.requestId}
                            >
                              {processing === request.requestId ? (
                                <>
                                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                                  Processing...
                                </>
                              ) : (
                                <>
                                  <Search className="h-4 w-4 mr-2" />
                                  Process & Generate ZKP
                                </>
                              )}
                            </Button>
                          )}
                        </>
                      )}
                      {request.status === 'PENDING_FILES' && (
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedRequest(request)
                            setShowFileUploadDialog(true)
                          }}
                          disabled={processing === request.requestId}
                        >
                          <Upload className="h-4 w-4 mr-2" />
                          Select Patient Files
                        </Button>
                      )}
                      {request.status === 'APPROVED' && (
                        request.requestType === 'ehr' ? (
                          <Badge variant="success">
                            <Shield className="h-3 w-3 mr-1" />
                            Files Shared
                          </Badge>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openZkpProofDialog(request)}
                            className="inline-flex"
                            title="View generated ZKP proof"
                          >
                            <Badge variant="success" className="cursor-pointer hover:opacity-90">
                              <Shield className="h-3 w-3 mr-1" />
                              ZKP Generated
                            </Badge>
                          </button>
                        )
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Outgoing Requests (Requests FROM this hospital) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="h-5 w-5 text-blue-600" />
            Outgoing Requests ({outgoingRequests.length})
            <Badge variant="secondary">Requests from {viewAsHospital}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {outgoingRequests.length === 0 ? (
            <p className="text-center text-gray-500 py-8">No outgoing requests</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request ID</TableHead>
                  <TableHead>To Hospital</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Organ/Patient</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>ZKP Proof</TableHead>
                  <TableHead>Verified</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {outgoingRequests.map(request => (
                  <TableRow key={request._id}>
                    <TableCell className="font-mono text-xs">
                      {request.requestId.substring(0, 16)}...
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-semibold">{request.donorHospital.name}</span>
                        <span className="text-xs text-gray-500">{request.donorHospital.hospitalId}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{request.requestType?.toUpperCase() || 'ORGAN'}</Badge>
                    </TableCell>
                    <TableCell>
                      {request.requestType === 'ehr' ? (
                        <div className="text-sm">
                          <div className="font-medium">{request.requestDetails?.patientName || 'N/A'}</div>
                          <div className="text-xs text-gray-500">ID: {request.requestDetails?.patientId || 'N/A'}</div>
                        </div>
                      ) : (
                        request.requestDetails?.organType || request.organType || 'N/A'
                      )}
                    </TableCell>
                    <TableCell>{getStatusBadge(request.status)}</TableCell>
                    <TableCell>
                      {request.requestType === 'ehr' ? (
                        <Badge variant="outline">N/A</Badge>
                      ) : request.zkpProof ? (
                        <button
                          type="button"
                          onClick={() => openZkpProofDialog(request)}
                          className="inline-flex"
                          title="View generated ZKP proof"
                        >
                          <Badge variant="success" className="cursor-pointer hover:opacity-90">
                            <Shield className="h-3 w-3 mr-1" />
                            {request.zkpProof.publicSignals?.[0] || 'Generated'}
                          </Badge>
                        </button>
                      ) : (
                        <Badge variant="secondary">Pending</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {request.requestType === 'ehr' ? (
                        <Badge variant="outline">N/A</Badge>
                      ) : request.recipientProofVerified ? (
                        <Badge variant="success">✅ Verified</Badge>
                      ) : (
                        <Badge variant="secondary">Not verified</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-2">
                        {/* EHR Request: Show View EHR Records when approved */}
                        {request.requestType === 'ehr' && request.status === 'APPROVED' && (
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => {
                              setSelectedRequest(request)
                              handleViewSharedData(request.requestId)
                            }}
                          >
                            <FileText className="h-4 w-4 mr-2" />
                            View EHR Records
                          </Button>
                        )}
                        
                        {/* Organ/Emergency: ZKP verification flow */}
                        {request.requestType !== 'ehr' && request.status === 'APPROVED' && !request.recipientProofVerified && request.zkpProof && (
                          <Button
                            size="sm"
                            onClick={() => handleVerifyProof(request.requestId)}
                            disabled={processing === request.requestId}
                          >
                            {processing === request.requestId ? (
                              <>
                                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                                Verifying...
                              </>
                            ) : (
                              <>
                                <Shield className="h-4 w-4 mr-2" />
                                Verify Proof
                              </>
                            )}
                          </Button>
                        )}
                        {request.requestType !== 'ehr' && request.recipientProofVerified && !request.approval?.approved && (
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => {
                              setSelectedRequest(request)
                              setShowDetailsDialog(true)
                            }}
                          >
                            <CheckCircle className="h-4 w-4 mr-2" />
                            Approve Match
                          </Button>
                        )}
                        {request.requestType !== 'ehr' && request.approval?.approved && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedRequest(request)
                              handleViewSharedData(request.requestId)
                            }}
                          >
                            <FileText className="h-4 w-4 mr-2" />
                            View Shared Data
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* New Request Dialog */}
      <Dialog open={showRequestForm} onOpenChange={setShowRequestForm} contentClassName="max-w-2xl">
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Send New Request</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Target Hospital *</Label>
              <Select
                value={newRequest.targetHospitalId}
                onValueChange={(value) => setNewRequest({ ...newRequest, targetHospitalId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select hospital" />
                </SelectTrigger>
                <SelectContent>
                  {getAvailableHospitals().map(hospital => (
                    <SelectItem key={hospital.hospitalId} value={hospital.hospitalId}>
                      {hospital.name} ({hospital.location.city}, {hospital.location.state})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Request Type *</Label>
              <Select
                value={newRequest.requestType}
                onValueChange={(value: any) => setNewRequest({ ...newRequest, requestType: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="organ">Organ Request</SelectItem>
                  <SelectItem value="ehr">EHR Transfer</SelectItem>
                  <SelectItem value="emergency">Emergency Request</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {newRequest.requestType !== 'ehr' && (
              <>
                <div>
                  <Label>Organ Type *</Label>
                  <Select
                    value={newRequest.organType}
                    onValueChange={(value) => setNewRequest({ ...newRequest, organType: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {organTypes.map(organ => (
                        <SelectItem key={organ} value={organ}>
                          {organ.replace('_', ' ')}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Blood Type *</Label>
                  <Select
                    value={newRequest.bloodType}
                    onValueChange={(value) => setNewRequest({ ...newRequest, bloodType: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {bloodTypes.map(type => (
                        <SelectItem key={type} value={type}>
                          {type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div>
              <Label>Urgency Level *</Label>
              <Select
                value={newRequest.urgencyLevel}
                onValueChange={(value) => setNewRequest({ ...newRequest, urgencyLevel: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {newRequest.requestType === 'ehr' && (
              <>
                <div>
                  <Label>Patient ID *</Label>
                  <Input
                    value={newRequest.patientId || ''}
                    onChange={(e) => setNewRequest({ ...newRequest, patientId: e.target.value })}
                    placeholder="Enter patient ID"
                  />
                </div>
                <div>
                  <Label>Patient Name *</Label>
                  <Input
                    value={newRequest.patientName || ''}
                    onChange={(e) => setNewRequest({ ...newRequest, patientName: e.target.value })}
                    placeholder="Enter patient name"
                  />
                </div>
                <div>
                  <Label>Patient Age *</Label>
                  <Input
                    type="number"
                    value={newRequest.patientAge || ''}
                    onChange={(e) => setNewRequest({ ...newRequest, patientAge: e.target.value })}
                    placeholder="Enter patient age"
                  />
                </div>
                <div>
                  <Label>Patient Condition *</Label>
                  <Input
                    value={newRequest.condition}
                    onChange={(e) => setNewRequest({ ...newRequest, condition: e.target.value })}
                    placeholder="e.g., Chronic kidney disease"
                  />
                </div>
              </>
            )}

            <div>
              <Label>Medical Justification *</Label>
              <Textarea
                value={newRequest.medicalJustification}
                onChange={(e) => setNewRequest({ ...newRequest, medicalJustification: e.target.value })}
                placeholder="Explain why this request is necessary..."
                rows={3}
              />
            </div>

            <div>
              <Label>Additional Information</Label>
              <Textarea
                value={newRequest.additionalInfo}
                onChange={(e) => setNewRequest({ ...newRequest, additionalInfo: e.target.value })}
                placeholder="Any additional details..."
                rows={2}
              />
            </div>

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setShowRequestForm(false)}>
                Cancel
              </Button>
              <Button onClick={handleSendRequest} disabled={processing === 'sending'}>
                {processing === 'sending' ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Send Request
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Approval Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Approve Match</DialogTitle>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="h-5 w-5 text-green-600" />
                  <span className="font-semibold text-green-900">ZKP Proof Verified</span>
                </div>
                <p className="text-sm text-green-700">
                  The donor hospital has confirmed an eligible donor exists. You can proceed with approval.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Request ID:</span>
                  <span className="font-mono">{selectedRequest.requestId.substring(0, 20)}...</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Donor Hospital:</span>
                  <span className="font-semibold">{selectedRequest.donorHospital.name}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Organ Type:</span>
                  <span className="font-semibold">{selectedRequest.organType}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">ZKP Status:</span>
                  <Badge variant="success">✅ Verified</Badge>
                </div>
              </div>

              <div>
                <Label>Approved By *</Label>
                <Input
                  value={approvalForm.approvedBy}
                  onChange={(e) => setApprovalForm({ ...approvalForm, approvedBy: e.target.value })}
                  placeholder="Enter your name"
                />
              </div>

              <div>
                <Label>Notes</Label>
                <Textarea
                  value={approvalForm.notes}
                  onChange={(e) => setApprovalForm({ ...approvalForm, notes: e.target.value })}
                  placeholder="Enter any notes or remarks..."
                  rows={3}
                />
              </div>

              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowDetailsDialog(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => handleApproveMatch(selectedRequest.requestId)}
                  disabled={processing === selectedRequest.requestId}
                >
                  {processing === selectedRequest.requestId ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Approving...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Approve Match
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ZKP Proof Viewer Dialog */}
      <Dialog open={showZkpProofDialog} onOpenChange={setShowZkpProofDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-600" />
              ZKP Proof Details
            </DialogTitle>
          </DialogHeader>

          {selectedProofRequest && (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="text-sm space-y-1">
                  <p><span className="font-semibold">Request ID:</span> {selectedProofRequest.requestId}</p>
                  <p><span className="font-semibold">Type:</span> {(selectedProofRequest.requestType || 'organ').toUpperCase()}</p>
                  <p><span className="font-semibold">Hospital:</span> {selectedProofRequest.requestingHospital?.name} → {selectedProofRequest.donorHospital?.name}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Protocol Metadata</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-gray-600">Proof Type:</span>
                      <Badge variant="outline">{selectedProofRequest.zkpProof?.proofType || 'eligibility'}</Badge>
                    </div>
                    <div>
                      <span className="text-gray-600">Verification Key:</span>
                      <p className="font-mono text-xs mt-1 break-all">{selectedProofRequest.zkpProof?.verificationKey || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-gray-600">Public Signals:</span>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {buildDerivedSignals(selectedProofRequest).map((signal, idx) => (
                          <Badge key={`${signal}-${idx}`} variant="secondary" className="font-mono text-xs">{signal}</Badge>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Decoded Proof Object</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <pre className="text-xs bg-gray-50 p-3 rounded overflow-x-auto max-h-64 whitespace-pre-wrap break-all">
{JSON.stringify(parseZkpProof(selectedProofRequest.zkpProof?.proof), null, 2) || 'Unable to decode proof'}
                    </pre>
                    {!selectedProofRequest.zkpProof?.proof && (
                      <p className="text-xs text-amber-700 mt-2">
                        Raw proof blob is not present on this request record. Signals and verification status are still available.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Raw ZKP Proof (Base64)</CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="text-xs bg-gray-50 p-3 rounded overflow-x-auto max-h-56 whitespace-pre-wrap break-all">
{selectedProofRequest.zkpProof?.proof || 'No proof available'}
                  </pre>
                  <div className="mt-3 flex justify-end">
                    <Button onClick={() => handleCopyProof(selectedProofRequest.zkpProof?.proof)}>
                      Copy Proof to Clipboard
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Shared Data Dialog */}
      {sharedData && (
        <Dialog open={!!sharedData} onOpenChange={() => setSharedData(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {selectedRequest?.requestType === 'ehr' ? '📁 EHR Records' : 'Shared Data (Privacy-Preserving)'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {selectedRequest?.requestType === 'ehr' ? (
                <>
                  {/* EHR Records View */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <p className="text-sm text-blue-700">
                      📋 Electronic Health Records for patient have been shared securely.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <h4 className="font-semibold mb-2">Patient Information</h4>
                      <div className="space-y-1 text-sm bg-gray-50 p-3 rounded-lg">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Patient ID:</span>
                          <span className="font-semibold">{selectedRequest.requestDetails?.patientId || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Patient Name:</span>
                          <span className="font-semibold">{selectedRequest.requestDetails?.patientName || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Age:</span>
                          <span className="font-semibold">{selectedRequest.requestDetails?.patientAge || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Condition:</span>
                          <span className="font-semibold">{selectedRequest.requestDetails?.condition || 'N/A'}</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h4 className="font-semibold mb-2">Shared EHR Files</h4>
                      <div className="space-y-2">
                        {(() => {
                          try {
                            // Try to get files from multiple possible locations
                            let files = []
                            
                            // From backend response (sharedData.sharedData)
                            if ((sharedData as any)?.sharedData?.encryptedPayload) {
                              const payload = typeof (sharedData as any).sharedData.encryptedPayload === 'string'
                                ? JSON.parse((sharedData as any).sharedData.encryptedPayload)
                                : (sharedData as any).sharedData.encryptedPayload
                              files = payload?.files || []
                            }
                            
                            // Fallback to selectedRequest
                            if (files.length === 0 && selectedRequest.sharedData?.encryptedPayload) {
                              const payload = typeof selectedRequest.sharedData.encryptedPayload === 'string'
                                ? JSON.parse(selectedRequest.sharedData.encryptedPayload)
                                : selectedRequest.sharedData.encryptedPayload
                              files = payload?.files || []
                            }
                            
                            if (files.length === 0) {
                              return <p className="text-sm text-gray-500">No files shared yet</p>
                            }
                            
                            return files.map((file: any, index: number) => (
                              <div key={index} className="flex items-center justify-between bg-gray-50 p-3 rounded-lg">
                                <div className="flex items-center gap-2">
                                  <FileText className="h-5 w-5 text-blue-600" />
                                  <div>
                                    <div className="font-medium text-sm">{file.fileName}</div>
                                    <div className="text-xs text-gray-500">
                                      {(file.fileSize / 1024).toFixed(1)} KB • {file.fileType}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => openSharedEHRFile(selectedRequest.requestId, index)}
                                  >
                                    Open
                                  </Button>
                                  <Badge variant="outline">Shared</Badge>
                                </div>
                              </div>
                            ))
                          } catch (e) {
                            console.error('Error parsing EHR files:', e)
                            return <p className="text-sm text-red-500">Error loading file information</p>
                          }
                        })()}
                      </div>
                    </div>

                    <div>
                      <h4 className="font-semibold mb-2">Transfer Details</h4>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">From Hospital:</span>
                          <span className="font-semibold">{selectedRequest.donorHospital?.name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Shared At:</span>
                          <span className="font-semibold">
                            {selectedRequest.sharedData?.sharedAt ? new Date(selectedRequest.sharedData.sharedAt).toLocaleString() : 'N/A'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Encryption:</span>
                          <Badge variant="success">{selectedRequest.sharedData?.encryptionMethod || 'AES-256-GCM'}</Badge>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button variant="outline" onClick={() => setSharedData(null)}>
                      Close
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  {/* Organ/Emergency Shared Data View */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <p className="text-sm text-blue-700">
                      This data is shared after approval. No patient identifiers or detailed medical records are included.
                    </p>
                  </div>

              <div className="space-y-3">
                <div>
                  <h4 className="font-semibold mb-2">Organ Information</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Organ Type:</span>
                      <span className="font-semibold">{(sharedData as SharedData).organType}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Compatibility Information</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Eligible:</span>
                      <Badge variant={(sharedData as SharedData).compatibilityInfo.eligible ? 'success' : 'destructive'}>
                        {(sharedData as SharedData).compatibilityInfo.eligible ? '✅ Yes' : '❌ No'}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Compatibility Score:</span>
                      <span className="font-semibold">{(sharedData as SharedData).compatibilityInfo.compatibilityScore}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Blood Compatible:</span>
                      <Badge variant={(sharedData as SharedData).compatibilityInfo.bloodCompatible ? 'success' : 'secondary'}>
                        {(sharedData as SharedData).compatibilityInfo.bloodCompatible ? '✅ Yes' : 'Unknown'}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Availability</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Status:</span>
                      <Badge variant="success">{(sharedData as SharedData).availability.status}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Estimated Window:</span>
                      <span className="font-semibold">{(sharedData as SharedData).availability.estimatedWindow}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Surgery Scheduling:</span>
                      <span className="text-gray-700">{(sharedData as SharedData).availability.surgeryScheduling}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Hospital Contact</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Hospital:</span>
                      <span className="font-semibold">{(sharedData as SharedData).hospitalContact.hospitalName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Hospital ID:</span>
                      <span className="font-mono">{(sharedData as SharedData).hospitalContact.hospitalId}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Coordinator Email:</span>
                      <span className="text-blue-600">{(sharedData as SharedData).hospitalContact.coordinatorEmail}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Coordinator Phone:</span>
                      <span className="text-blue-600">{(sharedData as SharedData).hospitalContact.coordinatorPhone}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={() => setSharedData(null)}>
                  Close
                </Button>
              </div>
              </>
            )}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* File Upload Dialog for EHR Requests */}
      <Dialog open={showFileUploadDialog} onOpenChange={setShowFileUploadDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>📁 Upload Patient EHR Files</DialogTitle>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-4">
              {/* Patient Details */}
              <div className="bg-blue-50 p-4 rounded-lg">
                <h3 className="font-semibold text-blue-900 mb-2">Patient Information</h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-gray-600">Patient ID:</span>
                    <span className="ml-2 font-medium">{selectedRequest.requestDetails?.patientId || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Name:</span>
                    <span className="ml-2 font-medium">{selectedRequest.requestDetails?.patientName || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Age:</span>
                    <span className="ml-2 font-medium">{selectedRequest.requestDetails?.patientAge || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Condition:</span>
                    <span className="ml-2 font-medium">{selectedRequest.requestDetails?.condition || 'N/A'}</span>
                  </div>
                </div>
              </div>

              {/* File Upload Section */}
              <div>
                <Label>Select Patient EHR Files *</Label>
                <Input
                  type="file"
                  multiple
                  onChange={(e) => {
                    if (e.target.files) {
                      setSelectedFiles(Array.from(e.target.files))
                    }
                  }}
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.dcm"
                  className="mt-2 cursor-pointer file:cursor-pointer file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Accepted formats: PDF, Images, Word documents, DICOM files
                </p>
              </div>

              {/* Selected Files List */}
              {selectedFiles.length > 0 && (
                <div className="bg-gray-50 p-3 rounded-lg">
                  <h4 className="font-medium text-sm mb-2">Selected Files ({selectedFiles.length})</h4>
                  <ul className="space-y-1">
                    {selectedFiles.map((file, index) => (
                      <li key={index} className="text-sm flex items-center justify-between">
                        <span className="flex items-center">
                          <FileText className="h-4 w-4 mr-2 text-gray-500" />
                          {file.name}
                        </span>
                        <span className="text-gray-500">
                          {(file.size / 1024).toFixed(1)} KB
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2 justify-end">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowFileUploadDialog(false)
                    setSelectedFiles([])
                    setSelectedRequest(null)
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleFileUpload}
                  disabled={selectedFiles.length === 0 || processing === selectedRequest.requestId}
                >
                  {processing === selectedRequest.requestId ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 mr-2" />
                      Upload Files ({selectedFiles.length})
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
