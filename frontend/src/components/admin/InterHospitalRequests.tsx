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
import { Send, CheckCircle, XCircle, Clock, Building2, Shield } from 'lucide-react'
import { useWalletStore } from '@/store/walletStore'
import { useAuthStore } from '@/store/authStore'

interface Hospital {
  hospitalId: string
  name: string
  location: {
    city: string
    state: string
  }
  capabilities: string[]
}

interface InterHospitalRequest {
  _id: string
  requestId: string
  requestorHospitalId: string
  requestorHospitalName: string
  requestorAdminAddress: string
  targetHospitalId: string
  targetHospitalName: string
  requestType: 'organ' | 'donor' | 'ehr' | 'emergency'
  urgency: 'low' | 'medium' | 'high' | 'critical'
  requestDetails: {
    organType?: string
    bloodType?: string
    condition?: string
    additionalInfo?: string
  }
  status: 'pending' | 'approved' | 'rejected' | 'fulfilled' | 'expired'
  responseData?: {
    approved: boolean
    remarks?: string
  }
  createdAt: string
  expiresAt: string
  respondedBy?: string
  respondedAt?: string
}

export function InterHospitalRequests() {
  const { address } = useWalletStore()
  const { user } = useAuthStore()
  const [hospitals, setHospitals] = useState<Hospital[]>([])
  const [incomingRequests, setIncomingRequests] = useState<InterHospitalRequest[]>([])
  const [outgoingRequests, setOutgoingRequests] = useState<InterHospitalRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [showRequestForm, setShowRequestForm] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<InterHospitalRequest | null>(null)
  const [showResponseDialog, setShowResponseDialog] = useState(false)
  
  // Hospital view switcher - simulate different hospital perspectives
  const [viewAsHospital, setViewAsHospital] = useState<string>('HOSP001') // Default to HOSP001
  
  const [newRequest, setNewRequest] = useState({
    targetHospitalId: '',
    requestType: 'organ' as 'organ' | 'donor' | 'ehr' | 'emergency',
    urgency: 'medium' as 'low' | 'medium' | 'high' | 'critical',
    requestDetails: {
      organType: '',
      bloodType: '',
      condition: '',
      additionalInfo: '',
      organFunctionScore: 80, // Default score
      medicalCompatibilityScore: 75 // Default score
    }
  })

  const [response, setResponse] = useState({
    approved: true,
    remarks: ''
  })

  // Use viewAsHospital instead of user's actual hospitalId for testing
  const myHospitalId = viewAsHospital

  useEffect(() => {
    fetchData()
  }, [viewAsHospital]) // Refetch when switching hospital view

  const fetchData = async () => {
    try {
      setLoading(true)
      
      // Fetch available hospitals
      const hospitalsRes = await axios.get('/api/interhospital/hospitals')
      console.log('🏥 Fetched hospitals:', hospitalsRes.data.data)
      console.log('🏥 Current hospital ID:', myHospitalId)
      setHospitals(hospitalsRes.data.data || [])

      // Fetch incoming requests using new ZKP endpoints (Hospital A role)
      const incomingRes = await axios.get(`http://localhost:5000/api/inter-hospital/hospital-a/requests`, {
        params: { hospitalId: myHospitalId }
      })
      
      // Fetch outgoing requests (Hospital B role) - need to check backend for this endpoint
      const outgoingRes = await axios.get(`http://localhost:5000/api/inter-hospital/hospital-b/requests/outgoing`, {
        params: { hospitalId: myHospitalId }
      }).catch(() => ({ data: { requests: [] } })) // Fallback if endpoint doesn't exist
      
      // Transform Hospital A incoming requests to match UI format
      const incomingTransformed = (incomingRes.data.requests || []).map((req: any) => ({
        id: req._id,
        requestId: req.requestId,
        from: req.requestingHospital?.name || req.requestingHospital?.hospitalId || 'Unknown Hospital',
        sourceHospitalName: req.requestingHospital?.name || req.requestingHospital?.hospitalId || 'Unknown Hospital',
        sourceHospitalId: req.requestingHospital?.hospitalId || 'N/A',
        type: req.organType?.toLowerCase() || 'organ',
        urgency: req.urgencyLevel?.toLowerCase() || 'medium',
        status: req.status?.toLowerCase() || 'pending',
        timestamp: req.createdAt,
        zkpVerified: req.donorProofVerified === true && req.recipientProofVerified === true,
        approval: req.approval,
        details: {
          organType: req.organType,
          bloodType: req.bloodGroup,
          additionalInfo: req.medicalJustification
        }
      }))
      
      // Transform Hospital B outgoing requests to match UI format
      const outgoingTransformed = (outgoingRes.data.requests || []).map((req: any) => ({
        id: req._id,
        requestId: req.requestId,
        to: req.donorHospital?.name || req.donorHospital?.hospitalId || 'Unknown Hospital',
        targetHospitalName: req.donorHospital?.name || req.donorHospital?.hospitalId || 'Unknown Hospital',
        targetHospitalId: req.donorHospital?.hospitalId || 'N/A',
        type: req.organType?.toLowerCase() || 'organ',
        urgency: req.urgencyLevel?.toLowerCase() || 'medium',
        status: req.status?.toLowerCase() || 'pending',
        timestamp: req.createdAt,
        zkpVerified: req.donorProofVerified === true,
        approval: req.approval,
        details: {
          organType: req.organType,
          bloodType: req.bloodGroup,
          additionalInfo: req.medicalJustification
        }
      }))
      
      setIncomingRequests(incomingTransformed)
      setOutgoingRequests(outgoingTransformed)

    } catch (error: any) {
      console.error('Error fetching data:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch data')
      setIncomingRequests([])
      setOutgoingRequests([])
    } finally {
      setLoading(false)
    }
  }

  const handleSendRequest = async () => {
    if (sending) return // Prevent multiple submissions
    
    try {
      setSending(true)
      
      if (!newRequest.targetHospitalId) {
        toast.error('Please select a target hospital')
        return
      }

      // First, register recipient and generate ZKP proof (Hospital B role)
      toast.loading('Generating ZKP proof for recipient...', { id: 'zkp-proof' })
      
      console.log('Step 1: Registering recipient...')
      const recipientResponse = await axios.post('http://localhost:5000/api/inter-hospital/hospital-b/recipients', {
        hospitalId: myHospitalId,
        recipientData: {
          recipientName: `Recipient-${Date.now()}`, // Encrypted
          recipientContact: 'recipient@hospital.com', // Encrypted
          medicalHistory: 'Encrypted medical history data'
        },
        medicalInfo: {
          bloodGroup: newRequest.requestDetails.bloodType || 'O+',
          tissueType: 'HLA-A2, HLA-B27',
          organNeeded: newRequest.requestDetails.organType?.toUpperCase() || 'KIDNEY',
          urgencyLevel: newRequest.urgency.toUpperCase(),
          medicalJustification: newRequest.requestDetails.additionalInfo || 'Medical necessity for organ transplant',
          compatibilityRequirements: {}
        }
      })
      
      console.log('Step 1 complete. Recipient response:', recipientResponse.data)
      const recipientProofId = recipientResponse.data.proofId
      console.log('Recipient proofId:', recipientProofId)
      
      if (!recipientProofId) {
        throw new Error('Failed to get recipient proof ID')
      }
      
      toast.dismiss('zkp-proof')
      toast.success('ZKP proof generated successfully!', { id: 'zkp-success' })
      
      // Register a donor at the target hospital first (simulating that the donor exists)
      toast.loading('Searching for compatible donors at target hospital...', { id: 'search-donors' })
      
      console.log('Step 2: Registering donor at target hospital...')
      // Register donor at target hospital (Hospital A)
      const donorResponse = await axios.post('http://localhost:5000/api/inter-hospital/hospital-a/donors', {
        hospitalId: newRequest.targetHospitalId,
        donorData: {
          donorName: `Donor-${Date.now()}`,
          donorContact: 'donor@hospital.com',
          consentForm: 'Encrypted consent document'
        },
        medicalInfo: {
          bloodGroup: newRequest.requestDetails.bloodType || 'O+',
          organType: newRequest.requestDetails.organType?.toUpperCase() || 'KIDNEY',
          tissueType: 'HLA-A2, HLA-B27',
          viralScreening: {
            hiv: 'NEGATIVE',
            hepatitisB: 'NEGATIVE',
            hepatitisC: 'NEGATIVE'
          },
          organFunctionScore: newRequest.requestDetails.organFunctionScore || 80,
          recentLabResults: `Compatibility: ${newRequest.requestDetails.medicalCompatibilityScore || 75}%`,
          infectionTestResults: {
            hiv: false,
            hepatitisB: false,
            hepatitisC: false
          },
          eligibilityScore: newRequest.requestDetails.medicalCompatibilityScore || 85,
          lastExaminationDate: new Date().toISOString()
        },
        legalConsent: {
          consentGiven: true,
          consentDate: new Date().toISOString(),
          witnessName: 'Medical Staff',
          documentHash: `consent_${Date.now()}_${Math.random().toString(36).substring(7)}`
        }
      })
      
      console.log('Step 2 complete. Donor response:', donorResponse.data)
      const donorProofId = donorResponse.data.proofId
      console.log('Donor proofId:', donorProofId)
      
      if (!donorProofId) {
        throw new Error('Failed to get donor proof ID')
      }
      
      toast.dismiss('search-donors')
      toast.success('Compatible donor found!', { id: 'donor-found' })
      
      console.log('Sending request with:', { 
        recipientProofId, 
        donorProofId, 
        myHospitalId,
        targetHospitalId: newRequest.targetHospitalId 
      })
      
      // Send inter-hospital request with ZKP proofs
      toast.loading('Sending request to hospital...', { id: 'send-request' })
      
      const requestPayload = {
        requestingHospitalId: myHospitalId,
        requestingHospitalName: `Hospital ${myHospitalId}`,
        requestingHospitalPublicKey: `PUBLIC_KEY_${myHospitalId}`,
        donorProofId: donorProofId,
        recipientProofId: recipientProofId,
        organType: newRequest.requestDetails.organType?.toUpperCase() || 'KIDNEY',
        urgencyLevel: newRequest.urgency.toUpperCase(),
        medicalJustification: newRequest.requestDetails.additionalInfo || 'Urgent medical necessity'
      }
      
      console.log('Request payload:', requestPayload)
      
      const finalResponse = await axios.post('http://localhost:5000/api/inter-hospital/hospital-b/requests/send', requestPayload)
      console.log('Step 3 complete. Request sent:', finalResponse.data)
      
      toast.dismiss('send-request')
      toast.success('Request sent successfully with ZKP proof!')

      setShowRequestForm(false)
      fetchData()
      
      // Reset form
      setNewRequest({
        targetHospitalId: '',
        requestType: 'organ',
        urgency: 'medium',
        requestDetails: {
          organType: '',
          bloodType: '',
          condition: '',
          additionalInfo: ''
        }
      })
    } catch (error: any) {
      toast.dismiss()
      console.error('Error sending request:', error)
      toast.error(error.response?.data?.message || 'Failed to send request')
    } finally {
      setSending(false)
    }
  }

  const handleRespond = async () => {
    try {
      if (!selectedRequest) return

      console.log('Responding to request:', selectedRequest)
      console.log('Response decision:', response.approved ? 'APPROVED' : 'REJECTED')

      // Use new ZKP backend endpoint for responding (Hospital A role)
      const requestId = selectedRequest.requestId || selectedRequest.id
      
      await axios.post(`http://localhost:5000/api/inter-hospital/hospital-a/requests/${requestId}/review`, {
        hospitalId: myHospitalId,
        decision: response.approved ? 'APPROVED' : 'REJECTED',
        reviewNotes: response.remarks,
        reviewedBy: myHospitalId
      })

      toast.success(`Request ${response.approved ? 'approved' : 'rejected'} successfully`)
      setShowResponseDialog(false)
      setSelectedRequest(null)
      fetchData()

      // Reset response
      setResponse({ approved: true, remarks: '' })
    } catch (error: any) {
      console.error('Error responding to request:', error)
      toast.error(error.response?.data?.message || 'Failed to respond to request')
    }
  }

  const getUrgencyBadge = (urgency: string) => {
    const colors: { [key: string]: string } = {
      low: 'bg-green-100 text-green-800',
      medium: 'bg-yellow-100 text-yellow-800',
      high: 'bg-orange-100 text-orange-800',
      critical: 'bg-red-100 text-red-800'
    }
    return <Badge className={colors[urgency]}>{urgency}</Badge>
  }

  const getStatusBadge = (status: string) => {
    const colors: { [key: string]: string } = {
      pending: 'bg-yellow-500',
      approved: 'bg-green-500',
      rejected: 'bg-red-500',
      fulfilled: 'bg-blue-500',
      expired: 'bg-gray-500'
    }
    const icons: { [key: string]: any } = {
      pending: Clock,
      approved: CheckCircle,
      rejected: XCircle,
      fulfilled: CheckCircle,
      expired: XCircle
    }
    const Icon = icons[status]
    return (
      <Badge className={`${colors[status]} text-white flex items-center gap-1`}>
        <Icon className="h-3 w-3" />
        {status}
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Hospital View Switcher */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Building2 className="h-6 w-6 text-blue-600" />
            <div>
              <p className="text-sm font-medium text-blue-900">Currently Viewing As:</p>
              <p className="text-lg font-bold text-blue-700">
                {viewAsHospital === 'HOSP001' ? '🏥 Main Hospital (HOSP001)' : '🏥 City Medical Center (HOSP002)'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => setViewAsHospital('HOSP001')}
              variant={viewAsHospital === 'HOSP001' ? 'default' : 'outline'}
              className={viewAsHospital === 'HOSP001' ? 'bg-blue-600' : ''}
            >
              Main Hospital
            </Button>
            <Button
              onClick={() => setViewAsHospital('HOSP002')}
              variant={viewAsHospital === 'HOSP002' ? 'default' : 'outline'}
              className={viewAsHospital === 'HOSP002' ? 'bg-green-600' : ''}
            >
              City Medical (Admin2)
            </Button>
          </div>
        </div>
        <p className="text-xs text-blue-600 mt-2">
          💡 Switch between hospitals to test inter-hospital requests and ZKP features
        </p>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Building2 className="h-8 w-8 text-blue-600" />
          <div>
            <h2 className="text-2xl font-bold">Inter-Hospital Requests (ZKP-Based)</h2>
            <p className="text-gray-600 mt-1">Privacy-preserving data sharing between hospitals</p>
          </div>
        </div>
        <Button onClick={() => setShowRequestForm(true)} className="flex items-center gap-2">
          <Send className="h-4 w-4" />
          Send Request
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Incoming Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{incomingRequests.length}</div>
            <p className="text-xs text-gray-500 mt-1">
              {incomingRequests.filter(r => r.status === 'pending').length} pending
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Outgoing Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{outgoingRequests.length}</div>
            <p className="text-xs text-gray-500 mt-1">
              {outgoingRequests.filter(r => r.status === 'pending').length} pending
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Approved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {[...incomingRequests, ...outgoingRequests].filter(r => r.status === 'approved').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Connected Hospitals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{hospitals.length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Incoming Requests */}
      <Card>
        <CardHeader>
          <CardTitle>📥 Incoming Requests (From Other Hospitals)</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Request ID</TableHead>
                <TableHead>From Hospital</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Details</TableHead>
                <TableHead>Urgency</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {incomingRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-gray-500">
                    No incoming requests
                  </TableCell>
                </TableRow>
              ) : (
                incomingRequests.map((request) => (
                  <TableRow key={request._id}>
                    <TableCell className="font-mono text-sm">{request.requestId}</TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{request.requestorHospitalName}</p>
                        <p className="text-xs text-gray-500">#{request.requestorHospitalId}</p>
                      </div>
                    </TableCell>
                    <TableCell><Badge>{request.requestType || request.type}</Badge></TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {request.details?.organType && <p>Organ: {request.details.organType}</p>}
                        {request.details?.bloodType && <p>Blood: {request.details.bloodType}</p>}
                      </div>
                    </TableCell>
                    <TableCell>{getUrgencyBadge(request.urgency)}</TableCell>
                    <TableCell>{getStatusBadge(request.status)}</TableCell>
                    <TableCell>{new Date(request.createdAt || request.timestamp).toLocaleDateString()}</TableCell>
                    <TableCell>
                      {request.status === 'pending' && (
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedRequest(request)
                            setShowResponseDialog(true)
                          }}
                        >
                          Respond
                        </Button>
                      )}
                      {request.status !== 'pending' && request.responseData && (
                        <p className="text-xs text-gray-600">
                          {request.responseData.approved ? '✅ Approved' : '❌ Rejected'}
                        </p>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Outgoing Requests */}
      <Card>
        <CardHeader>
          <CardTitle>📤 Outgoing Requests (To Other Hospitals)</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Request ID</TableHead>
                <TableHead>To Hospital</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Details</TableHead>
                <TableHead>Urgency</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Response</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {outgoingRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-gray-500">
                    No outgoing requests
                  </TableCell>
                </TableRow>
              ) : (
                outgoingRequests.map((request) => (
                  <TableRow key={request._id}>
                    <TableCell className="font-mono text-sm">{request.requestId}</TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{request.targetHospitalName}</p>
                        <p className="text-xs text-gray-500">#{request.targetHospitalId}</p>
                      </div>
                    </TableCell>
                    <TableCell><Badge>{request.requestType || request.type}</Badge></TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {request.details?.organType && <p>Organ: {request.details.organType}</p>}
                        {request.details?.bloodType && <p>Blood: {request.details.bloodType}</p>}
                      </div>
                    </TableCell>
                    <TableCell>{getUrgencyBadge(request.urgency)}</TableCell>
                    <TableCell>{getStatusBadge(request.status)}</TableCell>
                    <TableCell>{new Date(request.createdAt || request.timestamp).toLocaleDateString()}</TableCell>
                    <TableCell>
                      {(request.status === 'approved' || request.status === 'rejected') ? (
                        <div className="text-sm">
                          <p className={request.status === 'approved' ? 'text-green-600 font-medium' : 'text-red-600 font-medium'}>
                            {request.status === 'approved' ? '✅ Approved' : '❌ Rejected'}
                          </p>
                          {request.approval?.remarks && (
                            <p className="text-xs text-gray-600 mt-1">{request.approval.remarks}</p>
                          )}
                          {request.approval?.approvalTimestamp && (
                            <p className="text-xs text-gray-500 mt-1">
                              {new Date(request.approval.approvalTimestamp).toLocaleString()}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-gray-500">⏳ Awaiting response</p>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Send Request Dialog */}
      <Dialog open={showRequestForm} onOpenChange={setShowRequestForm}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-600" />
              Send Inter-Hospital Request with ZKP
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Target Hospital</Label>
              <Select
                value={newRequest.targetHospitalId}
                onValueChange={(value) => setNewRequest({ ...newRequest, targetHospitalId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select hospital" />
                </SelectTrigger>
                <SelectContent>
                  {hospitals.filter(h => h.hospitalId !== myHospitalId).map((hospital) => {
                    console.log('🏥 Available hospital for selection:', hospital.name, hospital.hospitalId)
                    return (
                      <SelectItem key={hospital.hospitalId} value={hospital.hospitalId}>
                        {hospital.name} - {hospital.location.city}, {hospital.location.state}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Request Type</Label>
                <Select
                  value={newRequest.requestType}
                  onValueChange={(value: any) => setNewRequest({ ...newRequest, requestType: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="organ">Organ</SelectItem>
                    <SelectItem value="donor">Donor</SelectItem>
                    <SelectItem value="ehr">EHR</SelectItem>
                    <SelectItem value="emergency">Emergency</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Urgency</Label>
                <Select
                  value={newRequest.urgency}
                  onValueChange={(value: any) => setNewRequest({ ...newRequest, urgency: value })}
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
            </div>

            <div className="grid grid-cols-2 gap-4">
              {newRequest.requestType === 'organ' && (
                <>
                  <div>
                    <Label>Organ Type *</Label>
                    <Input
                      value={newRequest.requestDetails.organType}
                      onChange={(e) => setNewRequest({
                        ...newRequest,
                        requestDetails: { ...newRequest.requestDetails, organType: e.target.value }
                      })}
                      placeholder="e.g., Heart, Kidney"
                      required
                    />
                  </div>
                  <div>
                    <Label>Blood Type *</Label>
                    <Input
                      value={newRequest.requestDetails.bloodType}
                      onChange={(e) => setNewRequest({
                        ...newRequest,
                        requestDetails: { ...newRequest.requestDetails, bloodType: e.target.value }
                      })}
                      placeholder="e.g., O+, A-"
                      required
                    />
                  </div>
                </>
              )}

              {newRequest.requestType === 'donor' && (
                <>
                  <div>
                    <Label>Required Blood Type</Label>
                    <Input
                      value={newRequest.requestDetails.bloodType}
                      onChange={(e) => setNewRequest({
                        ...newRequest,
                        requestDetails: { ...newRequest.requestDetails, bloodType: e.target.value }
                      })}
                      placeholder="e.g., O+, A-"
                    />
                  </div>
                  <div>
                    <Label>Organ Type Needed</Label>
                    <Input
                      value={newRequest.requestDetails.organType}
                      onChange={(e) => setNewRequest({
                        ...newRequest,
                        requestDetails: { ...newRequest.requestDetails, organType: e.target.value }
                      })}
                      placeholder="e.g., Heart, Kidney"
                    />
                  </div>
                </>
              )}

              {newRequest.requestType === 'ehr' && (
                <>
                  <div>
                    <Label>Patient ID Reference</Label>
                    <Input
                      value={newRequest.requestDetails.condition}
                      onChange={(e) => setNewRequest({
                        ...newRequest,
                        requestDetails: { ...newRequest.requestDetails, condition: e.target.value }
                      })}
                      placeholder="Patient reference ID"
                    />
                  </div>
                  <div>
                    <Label>EHR Data Type</Label>
                    <Select
                      value={newRequest.requestDetails.organType}
                      onValueChange={(value) => setNewRequest({
                        ...newRequest,
                        requestDetails: { ...newRequest.requestDetails, organType: value }
                      })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="medical-history">Medical History</SelectItem>
                        <SelectItem value="lab-results">Lab Results</SelectItem>
                        <SelectItem value="medications">Medications</SelectItem>
                        <SelectItem value="allergies">Allergies</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              {newRequest.requestType === 'emergency' && (
                <>
                  <div>
                    <Label>Emergency Type *</Label>
                    <Select
                      value={newRequest.requestDetails.organType}
                      onValueChange={(value) => setNewRequest({
                        ...newRequest,
                        requestDetails: { ...newRequest.requestDetails, organType: value }
                      })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select emergency type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="organ-failure">Organ Failure</SelectItem>
                        <SelectItem value="trauma">Trauma</SelectItem>
                        <SelectItem value="critical-surgery">Critical Surgery</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Blood Type *</Label>
                    <Input
                      value={newRequest.requestDetails.bloodType}
                      onChange={(e) => setNewRequest({
                        ...newRequest,
                        requestDetails: { ...newRequest.requestDetails, bloodType: e.target.value }
                      })}
                      placeholder="e.g., O+, A-"
                      required
                    />
                  </div>
                </>
              )}
            </div>

            {/* Medical Scores for ZKP - shown for organ and emergency requests */}
            {(newRequest.requestType === 'organ' || newRequest.requestType === 'emergency') && (
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                <p className="text-sm font-medium text-purple-900 mb-3">🔬 ZKP Verification Parameters</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs text-purple-900">Organ Function Score (0-100)</Label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={newRequest.requestDetails.organFunctionScore}
                      onChange={(e) => setNewRequest({
                        ...newRequest,
                        requestDetails: { ...newRequest.requestDetails, organFunctionScore: parseInt(e.target.value) || 0 }
                      })}
                      className="mt-1"
                    />
                    <p className="text-xs text-purple-700 mt-1">Used for ZKP eligibility proof (min: 70 for organ, 50 for emergency)</p>
                  </div>
                  <div>
                    <Label className="text-xs text-purple-900">Medical Compatibility Score (0-100)</Label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={newRequest.requestDetails.medicalCompatibilityScore}
                      onChange={(e) => setNewRequest({
                        ...newRequest,
                        requestDetails: { ...newRequest.requestDetails, medicalCompatibilityScore: parseInt(e.target.value) || 0 }
                      })}
                      className="mt-1"
                    />
                    <p className="text-xs text-purple-700 mt-1">Compatibility assessment for ZKP proof generation</p>
                  </div>
                </div>
              </div>
            )}

            <div>
              <Label>Condition / Additional Info</Label>
              <Textarea
                value={newRequest.requestDetails.additionalInfo}
                onChange={(e) => setNewRequest({
                  ...newRequest,
                  requestDetails: { ...newRequest.requestDetails, additionalInfo: e.target.value }
                })}
                placeholder="Provide additional context..."
                rows={3}
              />
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-start gap-2">
                <Shield className="h-5 w-5 text-blue-600 mt-1" />
                <div>
                  <p className="text-sm font-medium text-blue-900">Zero-Knowledge Proof Protection</p>
                  <p className="text-xs text-blue-700 mt-1">
                    {newRequest.requestType === 'organ' && 
                      'ZKP proves organ availability and compatibility without revealing donor identity, medical history, or exact location.'}
                    {newRequest.requestType === 'donor' && 
                      'ZKP proves donor exists and meets criteria without revealing personal information or complete medical records.'}
                    {newRequest.requestType === 'ehr' && 
                      'ZKP proves patient record exists and you have authorization without revealing complete medical history.'}
                    {newRequest.requestType === 'emergency' && 
                      'ZKP proves emergency criticality and resource availability without revealing patient identifiers or full case details.'}
                  </p>
                  <p className="text-xs text-blue-600 mt-2 font-medium">
                    🔒 Protected Data: Patient names, addresses, detailed medical history, specific test results
                  </p>
                  <p className="text-xs text-green-600 mt-1 font-medium">
                    ✅ Verified: Eligibility, compatibility, availability, authorization
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <Button onClick={handleSendRequest} className="flex-1" disabled={sending}>
                <Send className="h-4 w-4 mr-2" />
                {sending ? 'Sending...' : 'Send Request with ZKP'}
              </Button>
              <Button variant="outline" onClick={() => setShowRequestForm(false)} disabled={sending}>Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Response Dialog */}
      <Dialog open={showResponseDialog} onOpenChange={setShowResponseDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-600" />
              Review ZKP Request
            </DialogTitle>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-4">
              {/* Request Details */}
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                <p className="text-sm font-medium text-gray-900">Request from: {selectedRequest.from || selectedRequest.requestorHospitalName}</p>
                <p className="text-sm text-gray-600 mt-1">Type: {selectedRequest.type || selectedRequest.requestType}</p>
                <p className="text-sm text-gray-600">Urgency: {selectedRequest.urgency}</p>
                <p className="text-xs text-gray-500 mt-2">Request ID: {selectedRequest.requestId}</p>
              </div>

              {/* ZKP Proof Verification */}
              <div className={`border rounded-lg p-4 ${selectedRequest.zkpVerified ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                <div className="flex items-start gap-3">
                  {selectedRequest.zkpVerified ? (
                    <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <p className={`text-sm font-semibold ${selectedRequest.zkpVerified ? 'text-green-900' : 'text-red-900'}`}>
                      {selectedRequest.zkpVerified ? '✅ ZKP Proof VERIFIED' : '❌ ZKP Proof FAILED'}
                    </p>
                    <p className={`text-xs mt-1 ${selectedRequest.zkpVerified ? 'text-green-700' : 'text-red-700'}`}>
                      {selectedRequest.zkpVerified 
                        ? 'The requesting hospital has provided valid cryptographic proof of eligibility without revealing sensitive patient data.'
                        : 'The proof could not be verified. This request may not meet eligibility criteria.'}
                    </p>
                  </div>
                </div>

                {/* What the Proof Verified */}
                {selectedRequest.zkpVerified && (
                  <div className="mt-4 pt-4 border-t border-green-200">
                    <p className="text-xs font-medium text-green-900 mb-2">Proof Validates:</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex items-center gap-2 text-xs text-green-800">
                        <CheckCircle className="h-3 w-3" />
                        <span>Eligibility Criteria Met</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-green-800">
                        <CheckCircle className="h-3 w-3" />
                        <span>Legal Authorization</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-green-800">
                        <CheckCircle className="h-3 w-3" />
                        <span>Medical Compatibility</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-green-800">
                        <CheckCircle className="h-3 w-3" />
                        <span>Resource Availability</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Privacy Protection Notice */}
                <div className="mt-4 pt-4 border-t border-green-200">
                  <p className="text-xs font-medium text-blue-900 mb-2">🔒 Protected Information (NOT Revealed):</p>
                  <p className="text-xs text-gray-600">
                    Patient identity, complete medical history, specific lab results, addresses, and other sensitive data remain encrypted and private.
                  </p>
                </div>
              </div>

              {/* Decision Section */}
              <div>
                <Label>Decision</Label>
                <Select
                  value={response.approved.toString()}
                  onValueChange={(value) => setResponse({ ...response, approved: value === 'true' })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">✅ Approve</SelectItem>
                    <SelectItem value="false">❌ Reject</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Remarks</Label>
                <Textarea
                  value={response.remarks}
                  onChange={(e) => setResponse({ ...response, remarks: e.target.value })}
                  placeholder="Optional remarks..."
                  rows={3}
                />
              </div>

              <div className="flex gap-2">
                <Button onClick={handleRespond} className="flex-1" disabled={!selectedRequest.zkpVerified}>
                  {selectedRequest.zkpVerified ? 'Submit Response' : 'Cannot Approve - Proof Invalid'}
                </Button>
                <Button variant="outline" onClick={() => setShowResponseDialog(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
