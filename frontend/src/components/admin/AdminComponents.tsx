import { useState, useEffect, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { LineChart, Line, BarChart, Bar, PieChart, Pie, AreaChart, Area, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import axios from '@/lib/axios'
import toast from 'react-hot-toast'
import { jsPDF } from 'jspdf'

interface PendingDonor {
  _id: string
  donorId: number
  walletAddress: string
  name: string
  age: number
  bloodType: string
  organs: string[]
  medicalHistory: string
  status: string
  createdAt: string
  lastUpdated: string
  documents?: string[]
  contact?: {
    email: string
    phone: string
  }
  emergencyContact?: {
    name: string
    phone: string
    relationship: string
  }
}

export function DonorVerificationQueue() {
  const [pendingDonors, setPendingDonors] = useState<PendingDonor[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedDonor, setSelectedDonor] = useState<PendingDonor | null>(null)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [approvedDonorInfo, setApprovedDonorInfo] = useState<PendingDonor | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [bloodTypeFilter, setBloodTypeFilter] = useState('all')
  const [organTypeFilter, setOrganTypeFilter] = useState('all')
  const [sortBy, setSortBy] = useState('createdAt')
  const [selectedDonors, setSelectedDonors] = useState<string[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  useEffect(() => {
    fetchPendingDonors()
    
    // Set up WebSocket listener for real-time updates
    const socket = (window as any).socket
    if (socket) {
      socket.on('donor_approved', () => {
        fetchPendingDonors()
        toast.success('Donor list updated - new approval')
      })
      socket.on('donor_rejected', () => {
        fetchPendingDonors()
        toast.success('Donor list updated - new rejection')
      })
      socket.on('bulk_donor_action', () => {
        fetchPendingDonors()
        toast.success('Donor list updated - bulk action completed')
      })
    }

    return () => {
      if (socket) {
        socket.off('donor_approved')
        socket.off('donor_rejected')
        socket.off('bulk_donor_action')
      }
    }
  }, [bloodTypeFilter, organTypeFilter, sortBy, currentPage])

  const fetchPendingDonors = async () => {
    try {
      setIsLoading(true)
      const params: any = {
        sortBy,
        sortOrder: 'desc',
        page: currentPage,
        limit: 10
      }
      if (bloodTypeFilter !== 'all') params.bloodType = bloodTypeFilter
      if (organTypeFilter !== 'all') params.organType = organTypeFilter

      console.debug('[ADMIN FRONTEND] Fetching pending donors with params:', params)
      const response = await axios.get('/api/admin/donors/pending', {
        params
      })

      console.debug('[ADMIN FRONTEND] Donors response:', response.data)
      console.log(`[ADMIN FRONTEND] Found ${response.data.data?.length || 0} pending donors`)

      if (response.data.success) {
        setPendingDonors(response.data.data || [])
        setTotalPages(response.data.pagination?.totalPages || 1)
      }
    } catch (error: any) {
      console.error('❌ Error fetching pending donors:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch pending donors')
      setPendingDonors([])
    } finally {
      setIsLoading(false)
    }
  }

  const handleViewDetails = async (donor: PendingDonor) => {
    try {
      const response = await axios.get(`/api/admin/donors/${donor._id}/details`, {
      })

      if (response.data.success) {
        setSelectedDonor(response.data.data)
        setShowDetailsModal(true)
      }
    } catch (error: any) {
      console.error('❌ Error fetching donor details:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch donor details')
    }
  }

  const handleApprove = async (donor: PendingDonor) => {
    try {
      console.log(`[ADMIN FRONTEND] 🔍 Approving donor:`, {
        donorId: donor.donorId,
        walletAddress: donor.walletAddress,
        name: donor.name,
        _id: donor._id
      });

      const response = await axios.post('/api/admin/donors/approve', {
        donorId: donor.donorId,
        walletAddress: donor.walletAddress
      })

      console.log(`[ADMIN FRONTEND] ✅ Approve response:`, response.data);

      if (response.data.success) {
        // Show success modal instead of just toast
        setApprovedDonorInfo(donor)
        setShowSuccessModal(true)
        fetchPendingDonors()
        setSelectedDonors(selectedDonors.filter(id => id !== donor._id))
      }
    } catch (error: any) {
      console.error('❌ Error approving donor:', error)
      console.error('❌ Error response:', error.response?.data)
      toast.error(error.response?.data?.message || 'Failed to approve donor')
    }
  }

  const handleReject = async () => {
    if (!selectedDonor || !rejectReason.trim()) {
      toast.error('Please provide a rejection reason')
      return
    }

    try {
      console.log(`[ADMIN FRONTEND] 🔍 Rejecting donor:`, {
        donorId: selectedDonor.donorId,
        walletAddress: selectedDonor.walletAddress,
        reason: rejectReason
      });

      const response = await axios.post('/api/admin/donors/reject', {
        donorId: selectedDonor.donorId,
        walletAddress: selectedDonor.walletAddress,
        reason: rejectReason
      })

      console.log(`[ADMIN FRONTEND] ✅ Reject response:`, response.data);

      if (response.data.success) {
        toast.success(`❌ ${selectedDonor.name} rejected successfully`)
        fetchPendingDonors()
        setShowRejectModal(false)
        setRejectReason('')
        setSelectedDonor(null)
        setSelectedDonors(selectedDonors.filter(id => id !== selectedDonor._id))
      }
    } catch (error: any) {
      console.error('❌ Error rejecting donor:', error)
      console.error('❌ Error response:', error.response?.data)
      toast.error(error.response?.data?.message || 'Failed to reject donor')
    }
  }

  const handleBulkAction = async (action: 'approve' | 'reject') => {
    if (selectedDonors.length === 0) {
      toast.error('Please select donors first')
      return
    }

    if (action === 'reject' && !rejectReason.trim()) {
      toast.error('Please provide a rejection reason for bulk reject')
      return
    }

    try {
      const response = await axios.post('/api/admin/donors/bulk-action', {
        donorIds: selectedDonors.map(id => {
          const donor = pendingDonors.find(d => d._id === id)
          return donor?.donorId
        }).filter(Boolean),
        action,
        reason: action === 'reject' ? rejectReason : undefined
      })

      if (response.data.success) {
        const { success, failed } = response.data.data
        toast.success(`✅ Bulk ${action}: ${success.length} successful, ${failed.length} failed`)
        fetchPendingDonors()
        setSelectedDonors([])
        setRejectReason('')
      }
    } catch (error: any) {
      console.error('❌ Error performing bulk action:', error)
      toast.error(error.response?.data?.message || 'Failed to perform bulk action')
    }
  }

  const toggleDonorSelection = (donorId: string) => {
    setSelectedDonors(prev =>
      prev.includes(donorId) ? prev.filter(id => id !== donorId) : [...prev, donorId]
    )
  }

  const toggleSelectAll = () => {
    if (selectedDonors.length === pendingDonors.length) {
      setSelectedDonors([])
    } else {
      setSelectedDonors(pendingDonors.map(d => d._id))
    }
  }

  return (
    <>
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-[#0B1E3D]">
            ✅ Donor Verification Queue ({pendingDonors.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <Label>Blood Type</Label>
              <Select value={bloodTypeFilter} onValueChange={setBloodTypeFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Blood Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Blood Types</SelectItem>
                  <SelectItem value="A_POSITIVE">A+</SelectItem>
                  <SelectItem value="A_NEGATIVE">A-</SelectItem>
                  <SelectItem value="B_POSITIVE">B+</SelectItem>
                  <SelectItem value="B_NEGATIVE">B-</SelectItem>
                  <SelectItem value="AB_POSITIVE">AB+</SelectItem>
                  <SelectItem value="AB_NEGATIVE">AB-</SelectItem>
                  <SelectItem value="O_POSITIVE">O+</SelectItem>
                  <SelectItem value="O_NEGATIVE">O-</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[200px]">
              <Label>Organ Type</Label>
              <Select value={organTypeFilter} onValueChange={setOrganTypeFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Organs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Organs</SelectItem>
                  <SelectItem value="KIDNEY">Kidney</SelectItem>
                  <SelectItem value="LIVER">Liver</SelectItem>
                  <SelectItem value="HEART">Heart</SelectItem>
                  <SelectItem value="LUNG">Lung</SelectItem>
                  <SelectItem value="PANCREAS">Pancreas</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[200px]">
              <Label>Sort By</Label>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="createdAt">Date Submitted</SelectItem>
                  <SelectItem value="name">Name</SelectItem>
                  <SelectItem value="age">Age</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Bulk Actions */}
          {selectedDonors.length > 0 && (
            <div className="flex gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <span className="text-sm font-medium">{selectedDonors.length} selected</span>
              <Button size="sm" onClick={() => handleBulkAction('approve')} className="bg-green-600">
                Bulk Approve
              </Button>
              <Button size="sm" variant="outline" onClick={() => {
                setShowRejectModal(true)
                setSelectedDonor(null)
              }}>
                Bulk Reject
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelectedDonors([])}>
                Clear Selection
              </Button>
            </div>
          )}

          {/* Table */}
          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-2 text-sm text-gray-600">Loading donors...</p>
            </div>
          ) : pendingDonors.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No pending donors found
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Checkbox
                        checked={selectedDonors.length === pendingDonors.length && pendingDonors.length > 0}
                        onCheckedChange={toggleSelectAll}
                      />
                    </TableHead>
                    <TableHead>Donor ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Blood Type</TableHead>
                    <TableHead>Organs</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingDonors.map(donor => (
                    <TableRow key={donor._id}>
                      <TableCell>
                        <Checkbox
                          checked={selectedDonors.includes(donor._id)}
                          onCheckedChange={() => toggleDonorSelection(donor._id)}
                        />
                      </TableCell>
                      <TableCell>#{donor.donorId}</TableCell>
                      <TableCell>{donor.name}</TableCell>
                      <TableCell>
                        <Badge variant="default">{donor.bloodType.replace('_', '')}</Badge>
                      </TableCell>
                      <TableCell>
                        {donor.organs.map((organ, idx) => (
                          <Badge key={idx} variant="outline" className="mr-1">{organ}</Badge>
                        ))}
                      </TableCell>
                      <TableCell>{new Date(donor.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button size="sm" variant="ghost" onClick={() => handleViewDetails(donor)}>
                            View
                          </Button>
                          <Button size="sm" onClick={() => handleApprove(donor)} className="bg-green-600">
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => {
                            setSelectedDonor(donor)
                            setShowRejectModal(true)
                          }}>
                            Reject
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              <div className="flex justify-center gap-2 mt-4">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                >
                  Previous
                </Button>
                <span className="py-2 px-4 text-sm">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Details Modal */}
      <Dialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Donor Details - #{selectedDonor?.donorId}</DialogTitle>
          </DialogHeader>
          {selectedDonor && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs text-gray-500">Name</Label>
                  <p className="font-medium">{selectedDonor.name}</p>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Age</Label>
                  <p className="font-medium">{selectedDonor.age}</p>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Blood Type</Label>
                  <Badge>{selectedDonor.bloodType.replace('_', '')}</Badge>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Organs</Label>
                  <div className="flex gap-1 flex-wrap">
                    {selectedDonor.organs.map((organ, idx) => (
                      <Badge key={idx} variant="outline">{organ}</Badge>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <Label className="text-xs text-gray-500">Wallet Address</Label>
                <p className="font-mono text-sm">{selectedDonor.walletAddress}</p>
              </div>

              <div>
                <Label className="text-xs text-gray-500">Medical History</Label>
                <p className="text-sm whitespace-pre-wrap">{selectedDonor.medicalHistory}</p>
              </div>

              {selectedDonor.contact && (
                <div>
                  <Label className="text-xs text-gray-500">Contact Information</Label>
                  <div className="text-sm space-y-1">
                    <p>Email: {selectedDonor.contact.email}</p>
                    <p>Phone: {selectedDonor.contact.phone}</p>
                  </div>
                </div>
              )}

              {selectedDonor.emergencyContact && (
                <div>
                  <Label className="text-xs text-gray-500">Emergency Contact</Label>
                  <div className="text-sm space-y-1">
                    <p>Name: {selectedDonor.emergencyContact.name}</p>
                    <p>Phone: {selectedDonor.emergencyContact.phone}</p>
                    <p>Relationship: {selectedDonor.emergencyContact.relationship}</p>
                  </div>
                </div>
              )}

              {selectedDonor.documents && selectedDonor.documents.length > 0 && (
                <div>
                  <Label className="text-xs text-gray-500">Submitted Documents</Label>
                  <ul className="text-sm space-y-1">
                    {selectedDonor.documents.map((doc, idx) => (
                      <li key={idx} className="flex items-center gap-2">
                        <span>📄</span>
                        <span>{doc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Modal */}
      <Dialog open={showRejectModal} onOpenChange={setShowRejectModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedDonor ? `Reject Donor #${selectedDonor.donorId}` : `Bulk Reject ${selectedDonors.length} Donors`}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Rejection Reason *</Label>
              <Input
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter reason for rejection..."
                className="mt-1"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => {
                setShowRejectModal(false)
                setRejectReason('')
                setSelectedDonor(null)
              }}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (selectedDonor) {
                    handleReject()
                  } else {
                    handleBulkAction('reject')
                    setShowRejectModal(false)
                  }
                }}
                className="bg-red-600"
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Success Modal */}
      <Dialog open={showSuccessModal} onOpenChange={setShowSuccessModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-600">
              <span className="text-3xl">✅</span>
              Donor Approved Successfully!
            </DialogTitle>
          </DialogHeader>
          {approvedDonorInfo && (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="space-y-2">
                  <div>
                    <Label className="text-xs text-gray-500">Donor Name</Label>
                    <p className="font-semibold text-lg">{approvedDonorInfo.name}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs text-gray-500">Blood Type</Label>
                      <Badge variant="outline" className="mt-1">{approvedDonorInfo.bloodType}</Badge>
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500">Age</Label>
                      <p className="font-medium">{approvedDonorInfo.age}</p>
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Organs Pledged</Label>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {approvedDonorInfo.organs.map(organ => (
                        <Badge key={organ} className="bg-blue-100 text-blue-800">
                          {organ}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Wallet Address</Label>
                    <p className="font-mono text-xs text-gray-600 break-all">{approvedDonorInfo.walletAddress}</p>
                  </div>
                </div>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  <strong>📬 Notification sent:</strong> The donor has been notified of their approval via WebSocket.
                </p>
              </div>
              <div className="flex justify-end">
                <Button 
                  onClick={() => {
                    setShowSuccessModal(false)
                    setApprovedDonorInfo(null)
                  }}
                  className="bg-green-600"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

// ======================
// ALL DONORS LIST COMPONENT (View All Donors)
// ======================

interface AllDonor {
  _id: string
  donorId: number
  walletAddress: string
  name: string
  age: number
  bloodType: string
  organs: string[]
  status: string
  verifiedAt?: string
  verifiedBy?: string
  createdAt: string
  contact?: {
    email: string
    phone: string
  }
}

export function AllDonorsList() {
  const [allDonors, setAllDonors] = useState<AllDonor[]>([])
  const [filteredDonors, setFilteredDonors] = useState<AllDonor[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [searchBloodType, setSearchBloodType] = useState('all')
  const [searchStatus, setSearchStatus] = useState('all')
  const [searchName, setSearchName] = useState('')
  const [selectedDonor, setSelectedDonor] = useState<AllDonor | null>(null)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const itemsPerPage = 10

  useEffect(() => {
    fetchAllDonors()
  }, [])

  useEffect(() => {
    filterDonors()
  }, [allDonors, searchBloodType, searchStatus, searchName, currentPage])

  const fetchAllDonors = async () => {
    try {
      setIsLoading(true)
      console.log('[ADMIN FRONTEND] 🔍 Fetching ALL donors...')
      
      const response = await axios.get('/api/admin/donors/all')

      console.log('[ADMIN FRONTEND] ✅ All donors response:', response.data)

      if (response.data.success) {
        setAllDonors(response.data.data || [])
      }
    } catch (error: any) {
      console.error('❌ Error fetching all donors:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch donors')
      setAllDonors([])
    } finally {
      setIsLoading(false)
    }
  }

  const filterDonors = () => {
    let filtered = [...allDonors]

    // Filter by blood type
    if (searchBloodType !== 'all') {
      filtered = filtered.filter(donor => donor.bloodType === searchBloodType)
    }

    // Filter by status
    if (searchStatus !== 'all') {
      filtered = filtered.filter(donor => donor.status.toLowerCase() === searchStatus.toLowerCase())
    }

    // Filter by name
    if (searchName.trim()) {
      filtered = filtered.filter(donor => 
        donor.name.toLowerCase().includes(searchName.toLowerCase()) ||
        donor.walletAddress.toLowerCase().includes(searchName.toLowerCase())
      )
    }

    // Pagination
    const total = Math.ceil(filtered.length / itemsPerPage)
    setTotalPages(total)
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    setFilteredDonors(filtered.slice(startIndex, endIndex))
  }

  const handleViewDetails = (donor: AllDonor) => {
    setSelectedDonor(donor)
    setShowDetailsModal(true)
  }

  const getStatusBadge = (status: string) => {
    const statusLower = status.toLowerCase()
    switch (statusLower) {
      case 'verified':
        return <Badge className="bg-green-100 text-green-800">Verified</Badge>
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>
      case 'matched':
        return <Badge className="bg-blue-100 text-blue-800">Matched</Badge>
      case 'revoked':
        return <Badge className="bg-red-100 text-red-800">Revoked</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  return (
    <>
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-[#0B1E3D]">
            👥 View All Donors ({allDonors.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search and Filter Section */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <Label>Search by Name or Address</Label>
              <Input
                placeholder="Enter donor name or wallet address..."
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label>Filter by Blood Type</Label>
              <Select value={searchBloodType} onValueChange={setSearchBloodType}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Blood Types</SelectItem>
                  <SelectItem value="A+">A+</SelectItem>
                  <SelectItem value="A-">A-</SelectItem>
                  <SelectItem value="B+">B+</SelectItem>
                  <SelectItem value="B-">B-</SelectItem>
                  <SelectItem value="AB+">AB+</SelectItem>
                  <SelectItem value="AB-">AB-</SelectItem>
                  <SelectItem value="O+">O+</SelectItem>
                  <SelectItem value="O-">O-</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Filter by Status</Label>
              <Select value={searchStatus} onValueChange={setSearchStatus}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="verified">Verified</SelectItem>
                  <SelectItem value="matched">Matched</SelectItem>
                  <SelectItem value="revoked">Revoked</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mx-auto"></div>
              <p className="mt-2 text-sm text-gray-600">Loading donors...</p>
            </div>
          ) : filteredDonors.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {searchBloodType !== 'all' || searchStatus !== 'all' || searchName ? 
                'No donors found matching your search criteria' : 
                'No donors found in the system'
              }
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Donor ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Blood Type</TableHead>
                    <TableHead>Age</TableHead>
                    <TableHead>Organs</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Registered Date</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDonors.map(donor => (
                    <TableRow key={donor._id}>
                      <TableCell className="font-mono">{donor.donorId}</TableCell>
                      <TableCell className="font-medium">{donor.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-semibold">{donor.bloodType}</Badge>
                      </TableCell>
                      <TableCell>{donor.age}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {donor.organs.map((organ, idx) => (
                            <Badge key={idx} className="bg-blue-100 text-blue-800 text-xs">
                              {organ}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(donor.status)}
                      </TableCell>
                      <TableCell className="text-sm">
                        {new Date(donor.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Button size="sm" variant="ghost" onClick={() => handleViewDetails(donor)}>
                          View Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-center gap-2 mt-4">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </Button>
                  <span className="py-2 px-4 text-sm">
                    Page {currentPage} of {totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Donor Details Modal */}
      <Dialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Donor Details - {selectedDonor?.name}</DialogTitle>
          </DialogHeader>
          {selectedDonor && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs text-gray-500">Donor ID</Label>
                  <p className="font-mono font-semibold">{selectedDonor.donorId}</p>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Status</Label>
                  {getStatusBadge(selectedDonor.status)}
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Name</Label>
                  <p className="font-medium">{selectedDonor.name}</p>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Age</Label>
                  <p className="font-medium">{selectedDonor.age}</p>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Blood Type</Label>
                  <Badge variant="outline" className="font-semibold">{selectedDonor.bloodType}</Badge>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Registered Date</Label>
                  <p className="text-sm">{new Date(selectedDonor.createdAt).toLocaleString()}</p>
                </div>
                {selectedDonor.verifiedAt && (
                  <div>
                    <Label className="text-xs text-gray-500">Verified Date</Label>
                    <p className="text-sm">{new Date(selectedDonor.verifiedAt).toLocaleString()}</p>
                  </div>
                )}
              </div>
              <div>
                <Label className="text-xs text-gray-500">Organs Pledged</Label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {selectedDonor.organs.map((organ, idx) => (
                    <Badge key={idx} className="bg-blue-100 text-blue-800">
                      {organ}
                    </Badge>
                  ))}
                </div>
              </div>
              <div>
                <Label className="text-xs text-gray-500">Wallet Address</Label>
                <p className="font-mono text-sm text-gray-600 break-all bg-gray-50 p-2 rounded">
                  {selectedDonor.walletAddress}
                </p>
              </div>
              {selectedDonor.contact && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs text-gray-500">Email</Label>
                    <p className="text-sm">{selectedDonor.contact.email || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Phone</Label>
                    <p className="text-sm">{selectedDonor.contact.phone || 'N/A'}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

// Keep the old ApprovedDonorsList as alias for backward compatibility
export const ApprovedDonorsList = AllDonorsList;


interface AllocationMatch {
  _id: string
  matchId: string
  patient: {
    walletAddress: string
    name: string
    bloodType: string
    organNeeded: string
    urgencyLevel: string
  }
  donor: {
    walletAddress: string
    name: string
    bloodType: string
    organs: string[]
  }
  compatibility: {
    bloodTypeMatch: boolean
    tissueMatch: number
    hlaMatch: number
    overallScore: number
  }
  urgencyScore: number
  createdAt: string
  status: string
}

interface MatchDetails extends AllocationMatch {
  patient: AllocationMatch['patient'] & {
    age: number
    waitingSince: string
    medicalHistory: string
  }
  donor: AllocationMatch['donor'] & {
    age: number
    medicalHistory: string
  }
  compatibility: AllocationMatch['compatibility'] & {
    crossMatch: string
    viralScreening: string
    analysis: string
  }
}

export function OrganAllocationPanel() {
  const [pendingMatches, setPendingMatches] = useState<AllocationMatch[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedMatch, setSelectedMatch] = useState<MatchDetails | null>(null)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  useEffect(() => {
    fetchPendingMatches()

    // WebSocket real-time updates
    const socket = (window as any).socket
    if (socket) {
      socket.on('allocation_approved', () => {
        fetchPendingMatches()
        toast.success('Allocation list updated - new approval')
      })
      socket.on('allocation_rejected', () => {
        fetchPendingMatches()
        toast.success('Allocation list updated - new rejection')
      })
    }

    return () => {
      if (socket) {
        socket.off('allocation_approved')
        socket.off('allocation_rejected')
      }
    }
  }, [currentPage])

  const fetchPendingMatches = async () => {
    try {
      setIsLoading(true)
      console.log('[ADMIN FRONTEND] 🔍 Fetching pending allocations...')
      console.log('[ADMIN FRONTEND] 📡 Request URL: /api/admin/allocations/pending')
      console.log('[ADMIN FRONTEND] 📋 Params:', { page: currentPage, limit: 10 })
      
      const response = await axios.get('/api/admin/allocations/pending', {
        params: { page: currentPage, limit: 10 }
      })

      console.log('[ADMIN FRONTEND] ✅ Response received!')
      console.log('[ADMIN FRONTEND] 📊 Status:', response.status)
      console.log('[ADMIN FRONTEND] 📊 Success:', response.data.success)
      console.log('[ADMIN FRONTEND] 📊 Data type:', typeof response.data.data)
      console.log('[ADMIN FRONTEND] 📊 Data is array?:', Array.isArray(response.data.data))
      console.log('[ADMIN FRONTEND] 📊 Data length:', response.data.data?.length || 0)
      console.log('[ADMIN FRONTEND] 📋 Full response data:', JSON.stringify(response.data, null, 2))

      if (response.data.success) {
        const allocations = response.data.data || []
        console.log(`[ADMIN FRONTEND] ✅ Setting ${allocations.length} pending allocations to state`)
        setPendingMatches(allocations)
        setTotalPages(response.data.pagination?.totalPages || 1)
        
        if (allocations.length > 0) {
          console.log('[ADMIN FRONTEND] 📋 First allocation:', allocations[0])
        }
      } else {
        console.warn('[ADMIN FRONTEND] ⚠️ Response success was false')
        setPendingMatches([])
      }
    } catch (error: any) {
      console.error('❌ Error fetching pending matches:', error)
      console.error('❌ Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      })
      toast.error(error.response?.data?.message || 'Failed to fetch pending matches')
      setPendingMatches([])
    } finally {
      setIsLoading(false)
      console.log('[ADMIN FRONTEND] 🏁 Fetch completed, isLoading set to false')
    }
  }

  const handleViewDetails = async (match: AllocationMatch) => {
    try {
      const response = await axios.get(`/api/admin/allocations/${match._id}/match-details`, {
      })

      if (response.data.success) {
        setSelectedMatch(response.data.data)
        setShowDetailsModal(true)
      }
    } catch (error: any) {
      console.error('❌ Error fetching match details:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch match details')
    }
  }

  const handleApprove = async (match: AllocationMatch) => {
    try {
      console.log(`[ADMIN FRONTEND] 🔍 Approving allocation:`, {
        matchId: match.matchId,
        patientName: match.patient.name,
        donorName: match.donor.name,
        organType: match.patient.organNeeded
      });

      const response = await axios.post('/api/admin/allocations/approve', {
        matchId: match.matchId,
        patientAddress: match.patient.walletAddress,
        donorAddress: match.donor.walletAddress,
        organType: match.patient.organNeeded
      })

      console.log(`[ADMIN FRONTEND] ✅ Approve response:`, response.data);

      if (response.data.success) {
        toast.success(`✅ Match approved! ${match.donor.name} → ${match.patient.name} (${match.patient.organNeeded})`)
        setPendingMatches(prev => prev.filter(item => item.matchId !== match.matchId))
        await fetchPendingMatches()
      }
    } catch (error: any) {
      console.error('❌ Error approving allocation:', error)
      console.error('❌ Error response:', error.response?.data)
      const msg =
        error.response?.data?.message ||
        (error.code === 'ERR_NETWORK'
          ? 'Backend is offline (http://localhost:5000). Start backend: backend\\> npm run dev'
          : 'Failed to approve allocation')
      toast.error(msg)
    }
  }

  const handleReject = async () => {
    if (!selectedMatch || !rejectReason.trim()) {
      toast.error('Please provide a rejection reason')
      return
    }

    try {
      console.log(`[ADMIN FRONTEND] 🔍 Rejecting allocation:`, {
        matchId: selectedMatch.matchId,
        patientName: selectedMatch.patient.name,
        reason: rejectReason
      });

      const response = await axios.post('/api/admin/allocations/reject', {
        matchId: selectedMatch.matchId,
        reason: rejectReason
      })

      console.log(`[ADMIN FRONTEND] ✅ Reject response:`, response.data);

      if (response.data.success) {
        toast.success(`❌ Match rejected: ${selectedMatch.patient.name} - ${selectedMatch.patient.organNeeded}`)
        setPendingMatches(prev => prev.filter(item => item.matchId !== selectedMatch.matchId))
        await fetchPendingMatches()
        setShowRejectModal(false)
        setRejectReason('')
        setSelectedMatch(null)
      }
    } catch (error: any) {
      console.error('❌ Error rejecting allocation:', error)
      console.error('❌ Error response:', error.response?.data)
      const msg =
        error.response?.data?.message ||
        (error.code === 'ERR_NETWORK'
          ? 'Backend is offline (http://localhost:5000). Start backend: backend\\> npm run dev'
          : 'Failed to reject allocation')
      toast.error(msg)
    }
  }

  const handleGenerateReport = (match: MatchDetails) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' })
      let y = 50

      const addLine = (text: string, spacing = 22) => {
        doc.text(text, 40, y)
        y += spacing
      }

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(18)
      addLine('Organ Allocation Report', 28)

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(11)
      addLine(`Generated At: ${new Date().toLocaleString()}`)
      addLine(`Match ID: ${match.matchId || match._id}`)
      addLine(`Status: ${match.status}`)

      y += 6
      doc.setFont('helvetica', 'bold')
      addLine('Patient Details', 20)
      doc.setFont('helvetica', 'normal')
      addLine(`Name: ${match.patient.name}`)
      addLine(`Wallet: ${match.patient.walletAddress}`)
      addLine(`Age: ${match.patient.age}`)
      addLine(`Blood Type: ${match.patient.bloodType}`)
      addLine(`Organ Needed: ${match.patient.organNeeded}`)
      addLine(`Urgency: ${match.patient.urgencyLevel}`)

      y += 6
      doc.setFont('helvetica', 'bold')
      addLine('Donor Details', 20)
      doc.setFont('helvetica', 'normal')
      addLine(`Name: ${match.donor.name}`)
      addLine(`Wallet: ${match.donor.walletAddress}`)
      addLine(`Age: ${match.donor.age}`)
      addLine(`Blood Type: ${match.donor.bloodType}`)
      addLine(`Organs: ${match.donor.organs.join(', ')}`)

      y += 6
      doc.setFont('helvetica', 'bold')
      addLine('Compatibility Analysis', 20)
      doc.setFont('helvetica', 'normal')
      addLine(`Overall Score: ${match.compatibility.overallScore}%`)
      addLine(`Blood Type Match: ${match.compatibility.bloodTypeMatch ? 'Compatible' : 'Incompatible'}`)
      addLine(`Tissue Match: ${match.compatibility.tissueMatch}%`)
      addLine(`HLA Match: ${match.compatibility.hlaMatch}%`)
      addLine(`Cross Match: ${match.compatibility.crossMatch}`)
      addLine(`Viral Screening: ${match.compatibility.viralScreening}`)
      addLine(`Clinical Analysis: ${match.compatibility.analysis}`)

      if (y > 760) {
        doc.addPage()
        y = 50
      }

      doc.setFont('helvetica', 'italic')
      doc.setFontSize(9)
      addLine('Generated by MedLink Admin Dashboard', 16)

      doc.save(`allocation-report-${match.matchId || match._id}.pdf`)
      toast.success('PDF report generated successfully!')
    } catch (error: any) {
      console.error('❌ Error generating report:', error)
      toast.error('Failed to generate PDF report')
    }
  }

  const getUrgencyColor = (level: string) => {
    switch (level) {
      case 'CRITICAL': return 'bg-red-100 text-red-800 border-red-300'
      case 'HIGH': return 'bg-orange-100 text-orange-800 border-orange-300'
      case 'MEDIUM': return 'bg-yellow-100 text-yellow-800 border-yellow-300'
      case 'LOW': return 'bg-green-100 text-green-800 border-green-300'
      default: return 'bg-gray-100 text-gray-800 border-gray-300'
    }
  }

  return (
    <>
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-[#0B1E3D]">
            🏥 Organ Allocation Approval ({pendingMatches.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mx-auto"></div>
              <p className="mt-2 text-sm text-gray-600">Loading matches...</p>
            </div>
          ) : pendingMatches.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No pending allocation matches found
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Match ID</TableHead>
                    <TableHead>Patient</TableHead>
                    <TableHead>Organ</TableHead>
                    <TableHead>Urgency</TableHead>
                    <TableHead>Compatibility</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingMatches.map(match => (
                    <TableRow key={match._id}>
                      <TableCell className="font-mono">{match.matchId}</TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{match.patient.name}</div>
                          <div className="text-xs text-gray-500">{match.patient.bloodType}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{match.patient.organNeeded}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={getUrgencyColor(match.patient.urgencyLevel)}>
                          {match.patient.urgencyLevel}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className={`text-2xl font-bold ${match.donorId ? 'text-green-600' : 'text-gray-400'}`}>
                            {match.compatibility.overallScore}%
                          </div>
                          {!match.donorId && (
                            <Badge variant="outline" className="text-gray-500 border-gray-300">
                              Awaiting donor
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {new Date(match.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button type="button" size="sm" variant="ghost" onClick={() => handleViewDetails(match)}>
                            View
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleApprove(match)}
                            className="bg-green-600"
                            disabled={!match.donorId}
                            title={!match.donorId ? 'No donor available yet' : 'Approve match'}
                          >
                            Approve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              handleViewDetails(match).then(() => setShowRejectModal(true))
                            }}
                            disabled={!match.donorId}
                            title={!match.donorId ? 'No donor available yet' : 'Reject match'}
                          >
                            Reject
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              <div className="flex justify-center gap-2 mt-4">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                >
                  Previous
                </Button>
                <span className="py-2 px-4 text-sm">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Match Details Modal */}
      <Dialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Match Details - {selectedMatch?.matchId}</DialogTitle>
          </DialogHeader>
          {selectedMatch && (
            <div className="space-y-6">
              {/* Patient Information */}
              <div className="border rounded-lg p-4 bg-blue-50">
                <h3 className="font-semibold text-lg mb-3">Patient Information</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-gray-500">Name</Label>
                    <p className="font-medium">{selectedMatch.patient.name}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Age</Label>
                    <p className="font-medium">{selectedMatch.patient.age}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Blood Type</Label>
                    <Badge>{selectedMatch.patient.bloodType}</Badge>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Organ Needed</Label>
                    <Badge variant="outline">{selectedMatch.patient.organNeeded}</Badge>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Urgency Level</Label>
                    <Badge className={getUrgencyColor(selectedMatch.patient.urgencyLevel)}>
                      {selectedMatch.patient.urgencyLevel}
                    </Badge>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Waiting Since</Label>
                    <p className="text-sm">{new Date(selectedMatch.patient.waitingSince).toLocaleDateString()}</p>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-xs text-gray-500">Medical History</Label>
                    <p className="text-sm whitespace-pre-wrap">{selectedMatch.patient.medicalHistory}</p>
                  </div>
                </div>
              </div>

              {/* Donor Information */}
              <div className="border rounded-lg p-4 bg-green-50">
                <h3 className="font-semibold text-lg mb-3">Donor Information</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-gray-500">Name</Label>
                    <p className="font-medium">{selectedMatch.donor.name}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Age</Label>
                    <p className="font-medium">{selectedMatch.donor.age}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Blood Type</Label>
                    <Badge>{selectedMatch.donor.bloodType}</Badge>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Available Organs</Label>
                    <div className="flex gap-1 flex-wrap">
                      {selectedMatch.donor.organs.map((organ, idx) => (
                        <Badge key={idx} variant="outline">{organ}</Badge>
                      ))}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-xs text-gray-500">Medical History</Label>
                    <p className="text-sm whitespace-pre-wrap">{selectedMatch.donor.medicalHistory}</p>
                  </div>
                </div>
              </div>

              {/* Compatibility Analysis */}
              <div className="border rounded-lg p-4 bg-purple-50">
                <h3 className="font-semibold text-lg mb-3">Compatibility Analysis</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-gray-500">Blood Type Match</Label>
                    <p className="font-medium">
                      {selectedMatch.compatibility.bloodTypeMatch ? '✅ Compatible' : '❌ Incompatible'}
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Tissue Match</Label>
                    <p className="font-medium">{selectedMatch.compatibility.tissueMatch}%</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">HLA Match</Label>
                    <p className="font-medium">{selectedMatch.compatibility.hlaMatch}%</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Overall Score</Label>
                    <p className="text-2xl font-bold text-green-600">
                      {selectedMatch.compatibility.overallScore}%
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Cross Match</Label>
                    <Badge variant={selectedMatch.compatibility.crossMatch === 'NEGATIVE' ? 'default' : 'destructive'}>
                      {selectedMatch.compatibility.crossMatch}
                    </Badge>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Viral Screening</Label>
                    <Badge variant={selectedMatch.compatibility.viralScreening === 'NEGATIVE' ? 'default' : 'destructive'}>
                      {selectedMatch.compatibility.viralScreening}
                    </Badge>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-xs text-gray-500">Analysis</Label>
                    <p className="text-sm">{selectedMatch.compatibility.analysis}</p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => handleGenerateReport(selectedMatch)}>
                  📄 Generate PDF Report
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowRejectModal(true)}>
                  Reject Match
                </Button>
                <Button type="button" onClick={() => {
                  handleApprove(selectedMatch)
                  setShowDetailsModal(false)
                }} className="bg-green-600">
                  Approve Allocation
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Modal */}
      <Dialog open={showRejectModal} onOpenChange={setShowRejectModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Allocation Match</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Rejection Reason *</Label>
              <Input
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter reason for rejection..."
                className="mt-1"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={() => {
                setShowRejectModal(false)
                setRejectReason('')
              }}>
                Cancel
              </Button>
              <Button type="button" onClick={handleReject} className="bg-red-600">
                Confirm Rejection
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}



interface User {
  _id: string
  walletAddress: string
  name: string
  email: string
  role: 'patient' | 'doctor' | 'admin'
  isVerified: boolean
  isActive: boolean
  hospitalId?: string | null
  createdAt: string
  lastLogin: string
}

interface UserProfile extends User {
  activity: {
    totalLogins: number
    donationsRegistered: number
    organRequests: number
    ehrUploads: number
    notesReceived: number
    lastActivity: string
  }
  recentActions: Array<{
    type: string
    timestamp: string
    details: string
  }>
}

export function UserManagement() {
  const [users, setUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [verifiedFilter, setVerifiedFilter] = useState('all')
  const [activeFilter, setActiveFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null)
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [showRoleModal, setShowRoleModal] = useState(false)
  const [showBanModal, setShowBanModal] = useState(false)
  const [showCreateUserModal, setShowCreateUserModal] = useState(false)
  const [showCreateSuccessModal, setShowCreateSuccessModal] = useState(false)
  const [newRole, setNewRole] = useState('')
  const [banReason, setBanReason] = useState('')
  const [createRole, setCreateRole] = useState<'patient' | 'doctor'>('patient')
  const [createForm, setCreateForm] = useState({
    walletAddress: '',
    name: '',
    email: '',
    hospitalId: '',
    isVerified: true,
    isActive: true
  })
  const [createSuccessMessage, setCreateSuccessMessage] = useState('')

  useEffect(() => {
    fetchUsers()

    // WebSocket real-time updates
    const socket = (window as any).socket
    if (socket) {
      socket.on('role_assigned', () => {
        fetchUsers()
        toast.success('User list updated - role assigned')
      })
      socket.on('user_verified', () => {
        fetchUsers()
        toast.success('User list updated - user verified')
      })
      socket.on('user_banned', () => {
        fetchUsers()
        toast.success('User list updated - user banned')
      })
      socket.on('user_unbanned', () => {
        fetchUsers()
        toast.success('User list updated - user unbanned')
      })
      socket.on('admin_added', () => {
        fetchUsers()
        toast.success('User list updated - new admin added')
      })
      socket.on('user_created', () => {
        fetchUsers()
        toast.success('User list updated - new user added')
      })
    }

    return () => {
      if (socket) {
        socket.off('role_assigned')
        socket.off('user_verified')
        socket.off('user_banned')
        socket.off('user_unbanned')
        socket.off('admin_added')
        socket.off('user_created')
      }
    }
  }, [searchTerm, roleFilter, verifiedFilter, activeFilter, currentPage])

  const fetchUsers = async () => {
    try {
      setIsLoading(true)
      const params: any = {
        page: currentPage,
        limit: 20
      }
      if (searchTerm) params.search = searchTerm
      if (roleFilter !== 'all') params.role = roleFilter
      if (verifiedFilter !== 'all') params.isVerified = verifiedFilter
      if (activeFilter !== 'all') params.isActive = activeFilter

      const response = await axios.get('/api/admin/users', {
        params
      })

      if (response.data.success) {
        setUsers(response.data.data || [])
        setTotalPages(response.data.pagination?.totalPages || 1)
      }
    } catch (error: any) {
      console.error('❌ Error fetching users:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch users')
      setUsers([])
    } finally {
      setIsLoading(false)
    }
  }

  const handleViewProfile = async (user: User) => {
    try {
      const response = await axios.get(`/api/admin/users/${user.walletAddress}/profile`, {
      })

      if (response.data.success) {
        setSelectedUser(response.data.data)
        setShowProfileModal(true)
      }
    } catch (error: any) {
      console.error('❌ Error fetching user profile:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch user profile')
    }
  }

  const handleAssignRole = async () => {
    if (!selectedUser || !newRole) {
      toast.error('Please select a role')
      return
    }

    try {
      const response = await axios.post('/api/admin/users/assign-role', {
        walletAddress: selectedUser.walletAddress,
        role: newRole
      })

      if (response.data.success) {
        toast.success(`✅ Role assigned successfully!`)
        fetchUsers()
        setShowRoleModal(false)
        setNewRole('')
        setSelectedUser(null)
      }
    } catch (error: any) {
      console.error('❌ Error assigning role:', error)
      toast.error(error.response?.data?.message || 'Failed to assign role')
    }
  }

  const handleVerify = async (user: User) => {
    try {
      const response = await axios.put(`/api/admin/users/${user.walletAddress}/verify`, {}, {
      })

      if (response.data.success) {
        toast.success(`✅ User verified successfully!`)
        fetchUsers()
      }
    } catch (error: any) {
      console.error('❌ Error verifying user:', error)
      toast.error(error.response?.data?.message || 'Failed to verify user')
    }
  }

  const handleBan = async () => {
    if (!selectedUser || !banReason.trim()) {
      toast.error('Please provide a ban reason')
      return
    }

    try {
      const response = await axios.put(`/api/admin/users/${selectedUser.walletAddress}/ban`, {
        reason: banReason
      })

      if (response.data.success) {
        toast.success(`✅ User banned successfully`)
        fetchUsers()
        setShowBanModal(false)
        setBanReason('')
        setSelectedUser(null)
      }
    } catch (error: any) {
      console.error('❌ Error banning user:', error)
      toast.error(error.response?.data?.message || 'Failed to ban user')
    }
  }

  const handleUnban = async (user: User) => {
    try {
      const response = await axios.put(`/api/admin/users/${user.walletAddress}/unban`, {}, {
      })

      if (response.data.success) {
        toast.success(`✅ User unbanned successfully`)
        fetchUsers()
      }
    } catch (error: any) {
      console.error('❌ Error unbanning user:', error)
      toast.error(error.response?.data?.message || 'Failed to unban user')
    }
  }

  const openCreateUserModal = (role: 'patient' | 'doctor') => {
    setCreateRole(role)
    setCreateForm({
      walletAddress: '',
      name: '',
      email: '',
      hospitalId: '',
      isVerified: true,
      isActive: true
    })
    setShowCreateUserModal(true)
  }

  const handleCreateUser = async () => {
    if (!createForm.walletAddress.trim() || !createForm.name.trim() || !createForm.email.trim()) {
      toast.error('Wallet address, name and email are required')
      return
    }

    if (createRole === 'doctor' && !createForm.hospitalId.trim()) {
      toast.error('Hospital ID is required for doctor')
      return
    }

    try {
      const response = await axios.post('/api/admin/users/create', {
        walletAddress: createForm.walletAddress.trim(),
        name: createForm.name.trim(),
        email: createForm.email.trim(),
        role: createRole,
        hospitalId: createRole === 'doctor' ? createForm.hospitalId.trim() : undefined,
        isVerified: createForm.isVerified,
        isActive: createForm.isActive
      })

      if (response.data.success) {
        setShowCreateUserModal(false)
        setCreateSuccessMessage(response.data.message || `${createRole === 'doctor' ? 'Doctor' : 'Patient'} added successfully`)
        setShowCreateSuccessModal(true)
        fetchUsers()
      }
    } catch (error: any) {
      console.error('❌ Error creating user:', error)
      toast.error(error.response?.data?.message || 'Failed to create user')
    }
  }

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-purple-100 text-purple-800'
      case 'doctor': return 'bg-green-100 text-green-800'
      case 'patient': return 'bg-blue-100 text-blue-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  return (
    <>
      <Card className="w-full">
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-xl text-[#0B1E3D]">
              👥 User Management ({users.length})
            </CardTitle>
            <div className="flex gap-2">
              <Button onClick={() => openCreateUserModal('patient')} variant="outline">
                Add Patient
              </Button>
              <Button onClick={() => openCreateUserModal('doctor')} className="bg-green-600 hover:bg-green-700">
                Add Doctor
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <Label>Search</Label>
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search wallet, name, or email..."
                className="mt-1"
              />
            </div>

            <div className="flex-1 min-w-[150px]">
              <Label>Role</Label>
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="patient">Patient</SelectItem>
                  <SelectItem value="doctor">Doctor</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[150px]">
              <Label>Verified</Label>
              <Select value={verifiedFilter} onValueChange={setVerifiedFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="true">Verified</SelectItem>
                  <SelectItem value="false">Not Verified</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[150px]">
              <Label>Status</Label>
              <Select value={activeFilter} onValueChange={setActiveFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="true">Active</SelectItem>
                  <SelectItem value="false">Banned</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto"></div>
              <p className="mt-2 text-sm text-gray-600">Loading users...</p>
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No users found
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Wallet Address</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Login</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map(user => (
                    <TableRow key={user._id}>
                      <TableCell className="font-mono text-xs">
                        {user.walletAddress.slice(0, 8)}...{user.walletAddress.slice(-6)}
                      </TableCell>
                      <TableCell>{user.name}</TableCell>
                      <TableCell className="text-sm">{user.email}</TableCell>
                      <TableCell>
                        <Badge className={getRoleBadgeColor(user.role)}>
                          {user.role.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {user.isVerified && (
                            <Badge variant="default" className="text-xs">Verified</Badge>
                          )}
                          {!user.isActive && (
                            <Badge variant="destructive" className="text-xs">Banned</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {user.lastLogin ? new Date(user.lastLogin).toLocaleDateString() : 'Never'}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1 flex-wrap">
                          <Button size="sm" variant="ghost" onClick={() => handleViewProfile(user)}>
                            Profile
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => {
                            setSelectedUser(user as UserProfile)
                            setNewRole(user.role)
                            setShowRoleModal(true)
                          }}>
                            Role
                          </Button>
                          {!user.isVerified && (
                            <Button size="sm" variant="outline" onClick={() => handleVerify(user)}>
                              Verify
                            </Button>
                          )}
                          {user.isActive ? (
                            <Button size="sm" variant="destructive" onClick={() => {
                              setSelectedUser(user as UserProfile)
                              setShowBanModal(true)
                            }}>
                              Ban
                            </Button>
                          ) : (
                            <Button size="sm" variant="default" onClick={() => handleUnban(user)}>
                              Unban
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              <div className="flex justify-center gap-2 mt-4">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                >
                  Previous
                </Button>
                <span className="py-2 px-4 text-sm">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Profile Modal */}
      <Dialog open={showProfileModal} onOpenChange={setShowProfileModal}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>User Profile</DialogTitle>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs text-gray-500">Name</Label>
                  <p className="font-medium">{selectedUser.name}</p>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Email</Label>
                  <p className="text-sm">{selectedUser.email}</p>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Role</Label>
                  <Badge className={getRoleBadgeColor(selectedUser.role)}>
                    {selectedUser.role.toUpperCase()}
                  </Badge>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Status</Label>
                  <div className="flex gap-2">
                    {selectedUser.isVerified && <Badge>Verified</Badge>}
                    {selectedUser.isActive ? <Badge variant="default">Active</Badge> : <Badge variant="destructive">Banned</Badge>}
                  </div>
                </div>
                <div className="col-span-2">
                  <Label className="text-xs text-gray-500">Wallet Address</Label>
                  <p className="font-mono text-sm">{selectedUser.walletAddress}</p>
                </div>
              </div>

              {selectedUser.activity && (
                <div>
                  <h3 className="font-semibold mb-2">Activity Summary</h3>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-gray-50 p-3 rounded text-center">
                      <div className="text-xl font-bold">{selectedUser.activity.totalLogins}</div>
                      <div className="text-xs text-gray-600">Total Logins</div>
                    </div>
                    <div className="bg-gray-50 p-3 rounded text-center">
                      <div className="text-xl font-bold">{selectedUser.activity.organRequests}</div>
                      <div className="text-xs text-gray-600">Organ Requests</div>
                    </div>
                    <div className="bg-gray-50 p-3 rounded text-center">
                      <div className="text-xl font-bold">{selectedUser.activity.ehrUploads}</div>
                      <div className="text-xs text-gray-600">EHR Uploads</div>
                    </div>
                  </div>
                </div>
              )}

              {selectedUser.recentActions && selectedUser.recentActions.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-2">Recent Actions</h3>
                  <div className="space-y-2 max-h-[200px] overflow-y-auto">
                    {selectedUser.recentActions.map((action, idx) => (
                      <div key={idx} className="flex items-center gap-2 p-2 bg-gray-50 rounded text-sm">
                        <Badge variant="outline">{action.type}</Badge>
                        <span className="flex-1">{action.details}</span>
                        <span className="text-xs text-gray-500">
                          {new Date(action.timestamp).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Assign Role Modal */}
      <Dialog open={showRoleModal} onOpenChange={setShowRoleModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Role</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>User</Label>
              <p className="text-sm font-medium">{selectedUser?.name}</p>
              <p className="text-xs text-gray-500 font-mono">{selectedUser?.walletAddress}</p>
            </div>
            <div>
              <Label>Select Role *</Label>
              <Select value={newRole} onValueChange={setNewRole}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="patient">Patient</SelectItem>
                  <SelectItem value="doctor">Doctor</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => {
                setShowRoleModal(false)
                setNewRole('')
                setSelectedUser(null)
              }}>
                Cancel
              </Button>
              <Button onClick={handleAssignRole} className="bg-purple-600">
                Assign Role
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Ban User Modal */}
      <Dialog open={showBanModal} onOpenChange={setShowBanModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ban User</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>User</Label>
              <p className="text-sm font-medium">{selectedUser?.name}</p>
            </div>
            <div>
              <Label>Ban Reason *</Label>
              <Input
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="Enter reason for ban..."
                className="mt-1"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => {
                setShowBanModal(false)
                setBanReason('')
                setSelectedUser(null)
              }}>
                Cancel
              </Button>
              <Button onClick={handleBan} className="bg-red-600">
                Confirm Ban
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Patient/Doctor Modal */}
      <Dialog open={showCreateUserModal} onOpenChange={setShowCreateUserModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{createRole === 'doctor' ? 'Add Doctor' : 'Add Patient'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Wallet Address *</Label>
              <Input
                className="mt-1"
                placeholder="0x..."
                value={createForm.walletAddress}
                onChange={(e) => setCreateForm(prev => ({ ...prev, walletAddress: e.target.value }))}
              />
            </div>
            <div>
              <Label>Name *</Label>
              <Input
                className="mt-1"
                placeholder="Full name"
                value={createForm.name}
                onChange={(e) => setCreateForm(prev => ({ ...prev, name: e.target.value }))}
              />
            </div>
            <div>
              <Label>Email *</Label>
              <Input
                className="mt-1"
                type="email"
                placeholder="name@example.com"
                value={createForm.email}
                onChange={(e) => setCreateForm(prev => ({ ...prev, email: e.target.value }))}
              />
            </div>

            {createRole === 'doctor' && (
              <div>
                <Label>Hospital ID *</Label>
                <Input
                  className="mt-1"
                  placeholder="Hospital identifier"
                  value={createForm.hospitalId}
                  onChange={(e) => setCreateForm(prev => ({ ...prev, hospitalId: e.target.value }))}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Verification</Label>
                <Select
                  value={createForm.isVerified ? 'true' : 'false'}
                  onValueChange={(value) => setCreateForm(prev => ({ ...prev, isVerified: value === 'true' }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">Verified</SelectItem>
                    <SelectItem value="false">Not Verified</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select
                  value={createForm.isActive ? 'true' : 'false'}
                  onValueChange={(value) => setCreateForm(prev => ({ ...prev, isActive: value === 'true' }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">Active</SelectItem>
                    <SelectItem value="false">Banned</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setShowCreateUserModal(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreateUser}>
                Save User
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Center success dialog */}
      <Dialog open={showCreateSuccessModal} onOpenChange={setShowCreateSuccessModal}>
        <DialogContent className="max-w-sm text-center">
          <DialogHeader>
            <DialogTitle>Success</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-2">
            <div className="text-5xl text-green-600">✓</div>
            <p className="font-medium">{createSuccessMessage}</p>
          </div>
          <div className="flex justify-center">
            <Button onClick={() => setShowCreateSuccessModal(false)}>OK</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}


interface BlockchainEvent {
  _id: string
  event: string
  transactionHash: string
  blockNumber: number
  contractAddress: string
  initiator: string
  data: any
  timestamp: string
  gasUsed?: string
  gasPrice?: string
  rawLog?: any
}

export function BlockchainEventLog() {
  const [events, setEvents] = useState<BlockchainEvent[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [eventTypeFilter, setEventTypeFilter] = useState('all')
  const [contractFilter, setContractFilter] = useState('')
  const [initiatorFilter, setInitiatorFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalEventCount, setTotalEventCount] = useState(0)
  const [selectedEvent, setSelectedEvent] = useState<BlockchainEvent | null>(null)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [filterRefreshKey, setFilterRefreshKey] = useState(0)
  const [sortMode, setSortMode] = useState('newest')

  const normalizeBlockchainEvent = (eventData: any): BlockchainEvent => {
    const txHash = String(eventData?.transactionHash || eventData?.txHash || '')
    const block = Number(eventData?.blockNumber ?? 0)
    const timestamp = eventData?.timestamp || eventData?.createdAt || new Date().toISOString()
    const initiator = String(
      eventData?.initiator ||
      eventData?.from ||
      eventData?.sender ||
      eventData?.uploadedBy ||
      eventData?.approvedBy ||
      eventData?.grantedBy ||
      eventData?.revokedBy ||
      eventData?.account ||
      'N/A'
    )

    return {
      _id: String(eventData?._id || `${txHash || 'tx'}-${eventData?.logIndex ?? block}`),
      event: String(eventData?.event || 'UnknownEvent'),
      transactionHash: txHash,
      blockNumber: Number.isFinite(block) ? block : 0,
      contractAddress: String(eventData?.contractAddress || eventData?.contract || 'N/A'),
      initiator,
      data: eventData?.data || eventData?.args || {},
      timestamp: String(timestamp),
      gasUsed: eventData?.gasUsed,
      gasPrice: eventData?.gasPrice,
      rawLog: eventData?.rawLog
    }
  }

  const shorten = (value: string | undefined, left: number, right: number) => {
    const safe = String(value || '')
    if (!safe) return 'N/A'
    if (safe.length <= left + right + 3) return safe
    return `${safe.slice(0, left)}...${safe.slice(-right)}`
  }

  const sortEvents = (items: BlockchainEvent[]) => {
    const next = [...items]
    if (sortMode === 'oldest') {
      next.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      return next
    }
    if (sortMode === 'event_asc') {
      next.sort((a, b) => String(a.event || '').localeCompare(String(b.event || '')))
      return next
    }
    if (sortMode === 'event_desc') {
      next.sort((a, b) => String(b.event || '').localeCompare(String(a.event || '')))
      return next
    }

    // default newest first
    next.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    return next
  }

  const displayedEvents = useMemo(() => sortEvents(events), [events, sortMode])

  useEffect(() => {
    fetchEvents()
  }, [currentPage, filterRefreshKey])

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      fetchEvents()
    }, 8000)

    return () => window.clearInterval(intervalId)
  }, [currentPage, filterRefreshKey])

  useEffect(() => {
    // WebSocket real-time updates - always enabled
    const socket = (window as any).socket
    if (socket) {
      socket.on('blockchain_event', (eventData: any) => {
        const normalized = normalizeBlockchainEvent(eventData)
        setEvents(prev => [normalized, ...prev])
        setTotalEventCount(prev => prev + 1)
        toast.success(`New blockchain event: ${normalized.event}`)
      })

      return () => {
        socket.off('blockchain_event')
      }
    }
  }, [])

  const applyFilters = () => {
    setCurrentPage(1)
    setFilterRefreshKey(prev => prev + 1)
  }

  const clearFilters = () => {
    setEventTypeFilter('all')
    setContractFilter('')
    setInitiatorFilter('')
    setFromDate('')
    setToDate('')
    setCurrentPage(1)
    setFilterRefreshKey(prev => prev + 1)
  }

  const fetchEvents = async () => {
    try {
      setIsLoading(true)
      const params: any = {
        page: currentPage,
        limit: 50
      }
      if (eventTypeFilter !== 'all') params.eventType = eventTypeFilter
      if (contractFilter) params.contractAddress = contractFilter
      if (initiatorFilter) params.initiator = initiatorFilter
      if (fromDate) params.fromDate = fromDate
      if (toDate) params.toDate = toDate

      const response = await axios.get('/api/admin/blockchain/events', {
        params
      })

      if (response.data.success) {
        let nextEvents = (response.data.data || []).map((item: any) => normalizeBlockchainEvent(item))

        // Defensive client-side filter fallback in case backend query values differ by case/shape.
        if (eventTypeFilter !== 'all') {
          const expectedEvent = eventTypeFilter.trim().toLowerCase()
          nextEvents = nextEvents.filter((item: BlockchainEvent) => String(item.event || '').trim().toLowerCase() === expectedEvent)
        }

        setEvents(nextEvents)
        setTotalPages(response.data.pagination?.totalPages || 1)
        setTotalEventCount(response.data.pagination?.totalItems ?? nextEvents.length)
      }
    } catch (error: any) {
      console.error('❌ Error fetching blockchain events:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch events')
      setEvents([])
    } finally {
      setIsLoading(false)
    }
  }

  const handleViewDetails = async (event: BlockchainEvent) => {
    try {
      const response = await axios.get(`/api/admin/blockchain/events/${event._id}/details`, {
      })

      if (response.data.success) {
        setSelectedEvent(normalizeBlockchainEvent(response.data.data))
        setShowDetailsModal(true)
      }
    } catch (error: any) {
      console.error('❌ Error fetching event details:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch event details')
    }
  }

  const handleExport = async (format: 'csv' | 'json') => {
    try {
      if (format === 'csv') {
        // Generate CSV
        const headers = ['Transaction Hash', 'Event Type', 'Block Number', 'Contract', 'Initiator', 'Timestamp', 'Data']
        const csvRows = [headers.join(',')]
        
        events.forEach((event: BlockchainEvent) => {
          const row = [
            event.transactionHash,
            event.event,
            event.blockNumber,
            event.contractAddress,
            event.initiator,
            new Date(event.timestamp).toLocaleString(),
            `"${JSON.stringify(event.data || {}).replace(/"/g, '""')}"`
          ]
          csvRows.push(row.join(','))
        })
        
        const csvContent = csvRows.join('\n')
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `blockchain-events-${Date.now()}.csv`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
        
        toast.success('CSV exported successfully!')
      } else if (format === 'json') {
        // Generate JSON
        const jsonContent = JSON.stringify(events, null, 2)
        const blob = new Blob([jsonContent], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `blockchain-events-${Date.now()}.json`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
        
        toast.success('JSON exported successfully!')
      }
    } catch (error: any) {
      console.error('❌ Error exporting events:', error)
      toast.error('Failed to export events')
    }
  }

  const openExplorer = (txHash: string) => {
    const hash = String(txHash || '').trim()
    if (!/^0x[a-fA-F0-9]{64}$/.test(hash)) {
      toast.error('Invalid transaction hash')
      return
    }

    // Use configurable explorer base URL to avoid broken Etherscan links on local Ganache chains.
    const configuredBase = String((import.meta as any)?.env?.VITE_TX_EXPLORER_URL || '').trim()
    if (configuredBase) {
      const explorerUrl = `${configuredBase.replace(/\/$/, '')}/${hash}`
      window.open(explorerUrl, '_blank', 'noopener,noreferrer')
      return
    }

    // Local/internal fallback explorer: show decoded tx details via backend endpoint.
    const internalExplorerUrl = `${window.location.origin}/api/tx/${hash}/details`
    const opened = window.open(internalExplorerUrl, '_blank', 'noopener,noreferrer')
    if (opened) {
      toast.success('Opened transaction details')
      return
    }

    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(internalExplorerUrl).catch(() => undefined)
    }
    toast('Popup blocked. Transaction details URL copied.')
  }

  const getEventBadgeColor = (eventType: string) => {
    if (eventType.includes('Registered') || eventType.includes('Created')) return 'bg-blue-100 text-blue-800'
    if (eventType.includes('Approved') || eventType.includes('Granted')) return 'bg-green-100 text-green-800'
    if (eventType.includes('Rejected') || eventType.includes('Revoked')) return 'bg-red-100 text-red-800'
    if (eventType.includes('Updated') || eventType.includes('Modified')) return 'bg-yellow-100 text-yellow-800'
    return 'bg-gray-100 text-gray-800'
  }

  return (
    <>
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-[#0B1E3D]">
            🔔 Blockchain Events
          </CardTitle>
          <p className="text-sm text-gray-600">Total indexed events: {totalEventCount}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters and Controls */}
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <Label>Event Type</Label>
              <Select value={eventTypeFilter} onValueChange={setEventTypeFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Events</SelectItem>
                  <SelectItem value="DonorRegistered">Donor Registered</SelectItem>
                  <SelectItem value="DonorVerified">Donor Verified</SelectItem>
                  <SelectItem value="RequestCreated">Request Created</SelectItem>
                  <SelectItem value="OrganMatched">Organ Matched</SelectItem>
                  <SelectItem value="ConsentGranted">Consent Granted</SelectItem>
                  <SelectItem value="ConsentRevoked">Consent Revoked</SelectItem>
                  <SelectItem value="AllocationApproved">Allocation Approved</SelectItem>
                  <SelectItem value="AllocationCompleted">Allocation Completed</SelectItem>
                  <SelectItem value="EHRUploaded">EHR Uploaded</SelectItem>
                  <SelectItem value="RoleGranted">Role Granted</SelectItem>
                  <SelectItem value="RoleRevoked">Role Revoked</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[200px]">
              <Label>Sort By</Label>
              <Select value={sortMode} onValueChange={setSortMode}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="oldest">Oldest First</SelectItem>
                  <SelectItem value="event_asc">Event A-Z</SelectItem>
                  <SelectItem value="event_desc">Event Z-A</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[150px]">
              <Label>From Date</Label>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="mt-1"
              />
            </div>

            <div className="flex-1 min-w-[150px]">
              <Label>To Date</Label>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="mt-1"
              />
            </div>

            <div className="flex-1 min-w-[220px]">
              <Label>Contract Address</Label>
              <Input
                type="text"
                placeholder="0x..."
                value={contractFilter}
                onChange={(e) => setContractFilter(e.target.value)}
                className="mt-1"
              />
            </div>

            <div className="flex-1 min-w-[220px]">
              <Label>Initiator Address</Label>
              <Input
                type="text"
                placeholder="0x..."
                value={initiatorFilter}
                onChange={(e) => setInitiatorFilter(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={fetchEvents}>
              Refresh
            </Button>
            <Button size="sm" onClick={applyFilters}>
              Apply Filters
            </Button>
            <Button size="sm" variant="outline" onClick={clearFilters}>
              Clear Filters
            </Button>
          </div>

          {/* Export Buttons */}
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => handleExport('csv')}>
              📄 Export CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleExport('json')}>
              📋 Export JSON
            </Button>
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600 mx-auto"></div>
              <p className="mt-2 text-sm text-gray-600">Loading events...</p>
            </div>
          ) : events.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No blockchain events found
            </div>
          ) : (
            <>
              <div className="max-h-[360px] overflow-y-auto rounded-md border">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Event</TableHead>
                        <TableHead>Transaction Hash</TableHead>
                        <TableHead>Block</TableHead>
                        <TableHead>Initiator</TableHead>
                        <TableHead>Timestamp</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {displayedEvents.map(event => (
                        <TableRow key={event._id}>
                          <TableCell>
                            <Badge className={getEventBadgeColor(event.event)}>
                              {event.event}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {shorten(event.transactionHash, 10, 8)}
                          </TableCell>
                          <TableCell>{event.blockNumber}</TableCell>
                          <TableCell className="font-mono text-xs">
                            {shorten(event.initiator, 8, 6)}
                          </TableCell>
                          <TableCell className="text-sm">
                            {new Date(event.timestamp).toLocaleString()}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button size="sm" variant="ghost" onClick={() => handleViewDetails(event)}>
                                View
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => openExplorer(event.transactionHash)}>
                                🔗 Explorer
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* Pagination */}
              <div className="flex justify-center gap-2 mt-4">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                >
                  Previous
                </Button>
                <span className="py-2 px-4 text-sm">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Event Details Modal */}
      <Dialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Event Details</DialogTitle>
          </DialogHeader>
          {selectedEvent && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs text-gray-500">Event Type</Label>
                  <Badge className={getEventBadgeColor(selectedEvent.event)}>
                    {selectedEvent.event}
                  </Badge>
                </div>
                <div>
                  <Label className="text-xs text-gray-500">Block Number</Label>
                  <p className="font-medium">{selectedEvent.blockNumber}</p>
                </div>
              </div>

              <div>
                <Label className="text-xs text-gray-500">Transaction Hash</Label>
                <div className="flex items-center gap-2">
                  <p className="font-mono text-sm flex-1">{selectedEvent.transactionHash}</p>
                  <Button size="sm" variant="outline" onClick={() => openExplorer(selectedEvent.transactionHash)}>
                    🔗 View on Explorer
                  </Button>
                </div>
              </div>

              <div>
                <Label className="text-xs text-gray-500">Contract Address</Label>
                <p className="font-mono text-sm">{selectedEvent.contractAddress}</p>
              </div>

              <div>
                <Label className="text-xs text-gray-500">Initiator</Label>
                <p className="font-mono text-sm">{selectedEvent.initiator}</p>
              </div>

              {selectedEvent.gasUsed && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs text-gray-500">Gas Used</Label>
                    <p className="text-sm">{selectedEvent.gasUsed}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Gas Price</Label>
                    <p className="text-sm">{selectedEvent.gasPrice} Gwei</p>
                  </div>
                </div>
              )}

              <div>
                <Label className="text-xs text-gray-500">Timestamp</Label>
                <p className="text-sm">{new Date(selectedEvent.timestamp).toLocaleString()}</p>
              </div>

              <div>
                <Label className="text-xs text-gray-500">Event Data (JSON)</Label>
                <pre className="bg-gray-100 p-3 rounded text-xs overflow-x-auto">
                  {JSON.stringify(selectedEvent.data, null, 2)}
                </pre>
              </div>

              {selectedEvent.rawLog && (
                <div>
                  <Label className="text-xs text-gray-500">Raw Log Data</Label>
                  <pre className="bg-gray-100 p-3 rounded text-xs overflow-x-auto max-h-[200px]">
                    {JSON.stringify(selectedEvent.rawLog, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}


interface SystemStatistics {
  overview: {
    totalUsers: number
    totalUsersGrowth: number
    verifiedDonors: number
    verifiedDonorsGrowth: number
    completedAllocations: number
    completedAllocationsGrowth: number
    ehrRecords: number
    ehrRecordsGrowth: number
    blockchainTransactions: number
  }
  registrationTrend: Array<{ date: string; count: number }>
  donorsByBloodType: Array<{ bloodType: string; count: number }>
  organRequestsByType: Array<{ organ: string; count: number }>
  ehrUploadsTrend: Array<{ date: string; count: number }>
  allocationSuccess: { successful: number; failed: number; pending: number }
  recentActivity: Array<{
    type: string
    user: string
    description: string
    timestamp: string
  }>
}

export function SystemStats() {
  const [stats, setStats] = useState<SystemStatistics | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [filtersApplied, setFiltersApplied] = useState(false)

  useEffect(() => {
    fetchStats()
  }, [])

  const applyDateFilters = async () => {
    if (fromDate && toDate) {
      const start = new Date(fromDate)
      const end = new Date(toDate)
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start.getTime() > end.getTime()) {
        toast.error('From Date must be before To Date')
        return
      }
    }
    setFiltersApplied(true)
    await fetchStats()
  }

  const clearDateFilters = async () => {
    setFromDate('')
    setToDate('')
    setFiltersApplied(false)
    await fetchStats(true)
  }

  const fetchStats = async (ignoreDates: boolean = false) => {
    try {
      setIsLoading(true)
      const params: any = {}
      if (!ignoreDates) {
        if (fromDate) params.fromDate = fromDate
        if (toDate) params.toDate = toDate
      }

      const response = await axios.get('/api/admin/dashboard/stats', {
        params
      })

      if (response.data.success) {
        setStats(response.data.data)
      }
    } catch (error: any) {
      console.error('❌ Error fetching statistics:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch statistics')
    } finally {
      setIsLoading(false)
    }
  }

  const handleExportReport = async () => {
    try {
      if (!stats) {
        toast.error('No data to export')
        return
      }

      // Generate comprehensive statistics report as JSON
      const reportData = {
        exportDate: new Date().toISOString(),
        dateRange: {
          from: fromDate || 'All time',
          to: toDate || 'Present'
        },
        overview: stats.overview,
        registrationTrend: stats.registrationTrend,
        donorsByBloodType: stats.donorsByBloodType,
        organRequestsByType: stats.organRequestsByType,
        ehrUploadsTrend: stats.ehrUploadsTrend,
        allocationSuccess: stats.allocationSuccess,
        recentActivity: stats.recentActivity
      }

      // Export as JSON
      const jsonContent = JSON.stringify(reportData, null, 2)
      const blob = new Blob([jsonContent], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `system-statistics-report-${Date.now()}.json`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      toast.success('Report exported successfully!')
    } catch (error: any) {
      console.error('❌ Error exporting report:', error)
      toast.error('Failed to export report')
    }
  }

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316']

  if (isLoading && !stats) {
    return (
      <Card className="w-full">
        <CardContent className="py-12">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto"></div>
            <p className="mt-4 text-sm text-gray-600">Loading statistics...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[150px]">
              <Label>From Date</Label>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="flex-1 min-w-[150px]">
              <Label>To Date</Label>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="mt-1"
              />
            </div>
            <Button onClick={applyDateFilters} disabled={isLoading}>
              Apply
            </Button>
            <Button variant="outline" onClick={clearDateFilters} disabled={isLoading || (!fromDate && !toDate && !filtersApplied)}>
              Clear
            </Button>
            <Button
              variant="outline"
              onClick={handleExportReport}
            >
              Export Report (JSON)
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Overview Cards */}
      {stats && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-gray-900">{stats.overview.totalUsers}</div>
                  <div className="text-sm text-gray-600">Total Users</div>
                  <div className={`text-xs mt-1 ${stats.overview.totalUsersGrowth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {stats.overview.totalUsersGrowth >= 0 ? '↑' : '↓'} {Math.abs(stats.overview.totalUsersGrowth)}%
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-900">{stats.overview.verifiedDonors}</div>
                  <div className="text-sm text-blue-600">Verified Donors</div>
                  <div className={`text-xs mt-1 ${stats.overview.verifiedDonorsGrowth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {stats.overview.verifiedDonorsGrowth >= 0 ? '↑' : '↓'} {Math.abs(stats.overview.verifiedDonorsGrowth)}%
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-green-900">{stats.overview.completedAllocations}</div>
                  <div className="text-sm text-green-600">Completed Allocations</div>
                  <div className={`text-xs mt-1 ${stats.overview.completedAllocationsGrowth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {stats.overview.completedAllocationsGrowth >= 0 ? '↑' : '↓'} {Math.abs(stats.overview.completedAllocationsGrowth)}%
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-purple-900">{stats.overview.ehrRecords}</div>
                  <div className="text-sm text-purple-600">EHR Records</div>
                  <div className={`text-xs mt-1 ${stats.overview.ehrRecordsGrowth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {stats.overview.ehrRecordsGrowth >= 0 ? '↑' : '↓'} {Math.abs(stats.overview.ehrRecordsGrowth)}%
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-orange-900">{stats.overview.blockchainTransactions}</div>
                  <div className="text-sm text-orange-600">Blockchain Transactions</div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* User Registrations Line Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">📈 User Registrations Trend</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={stats.registrationTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2} name="Registrations" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Donors by Blood Type Pie Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">🩸 Donors by Blood Type</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={stats.donorsByBloodType}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={(entry) => `${entry.bloodType}: ${entry.count}`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="count"
                    >
                      {stats.donorsByBloodType.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Organ Requests Bar Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">🫀 Organ Requests by Type</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={stats.organRequestsByType}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="organ" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="count" fill="#10b981" name="Requests" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* EHR Uploads Area Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">📊 EHR Uploads Trend</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <AreaChart data={stats.ehrUploadsTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Area type="monotone" dataKey="count" stroke="#8b5cf6" fill="#8b5cf6" name="Uploads" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row 3 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Allocation Success Rate Donut Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">✅ Allocation Success Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Successful', value: stats.allocationSuccess.successful },
                        { name: 'Failed', value: stats.allocationSuccess.failed },
                        { name: 'Pending', value: stats.allocationSuccess.pending }
                      ]}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      fill="#8884d8"
                      paddingAngle={5}
                      dataKey="value"
                      label
                    >
                      <Cell fill="#10b981" />
                      <Cell fill="#ef4444" />
                      <Cell fill="#f59e0b" />
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Recent Activity Feed */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">🔔 Recent Activity</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-[250px] overflow-y-auto">
                  {stats.recentActivity.map((activity, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-2 bg-gray-50 rounded">
                      <Badge variant="outline" className="mt-1">{activity.type}</Badge>
                      <div className="flex-1">
                        <p className="text-sm">{activity.description}</p>
                        <p className="text-xs text-gray-500 font-mono mt-1">
                          {activity.user.slice(0, 8)}...{activity.user.slice(-6)}
                        </p>
                      </div>
                      <div className="text-xs text-gray-500 whitespace-nowrap">
                        {new Date(activity.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}

export function ContractInteraction() {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl text-[#0B1E3D]">⚙️ Contract Administration</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Button className="bg-indigo-600 hover:bg-indigo-700">View Contract State</Button>
          <Button variant="outline" className="border-red-500 text-red-600">Emergency Pause</Button>
        </div>
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
          <p className="text-yellow-800 text-sm">
            ⚠️ Use contract administration features carefully. All actions are logged on the blockchain.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

// ===================== FEATURE 6: CONTRACT MANAGEMENT =====================

interface ContractInfo {
  name: string
  address: string
  deploymentDate: string
  totalTxns: number
  balance: string
  status: 'Active' | 'Paused' | 'Inactive'
  network: string
}

interface ContractState {
  totalDonors?: number
  totalRequests?: number
  totalEHRRecords?: number
  admins?: string[]
  paused: boolean
}

export function ContractManagement() {
  const [contracts, setContracts] = useState<ContractInfo[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedContract, setSelectedContract] = useState<ContractInfo | null>(null)
  const [contractState, setContractState] = useState<ContractState | null>(null)
  const [showStateModal, setShowStateModal] = useState(false)
  const [showPauseModal, setShowPauseModal] = useState(false)
  const [showFunctionModal, setShowFunctionModal] = useState(false)
  const [selectedFunction, setSelectedFunction] = useState('')
  const [functionParams, setFunctionParams] = useState<Record<string, string>>({})

  useEffect(() => {
    fetchContracts()
  }, [])

  const fetchContracts = async () => {
    try {
      setIsLoading(true)
      const response = await axios.get('/api/admin/contracts/info', {
      })

      if (response.data.success) {
        setContracts(response.data.data.contracts)
      }
    } catch (error: any) {
      console.error('❌ Error fetching contracts:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch contracts')
    } finally {
      setIsLoading(false)
    }
  }

  const handleViewState = async (contract: ContractInfo) => {
    try {
      setSelectedContract(contract)
      const response = await axios.get(`/api/admin/contracts/state/${contract.name}`, {
      })

      if (response.data.success) {
        setContractState(response.data.data)
        setShowStateModal(true)
      }
    } catch (error: any) {
      console.error('❌ Error fetching contract state:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch contract state')
    }
  }

  const handlePauseToggle = async (contract: ContractInfo) => {
    setSelectedContract(contract)
    setShowPauseModal(true)
  }

  const confirmPauseToggle = async () => {
    try {
      if (!selectedContract) return

      const adminAddress = localStorage.getItem('walletAddress')
      
      const response = await axios.post('/api/admin/contracts/pause', {
        contractName: selectedContract.name,
        adminAddress,
        action: selectedContract.status === 'Active' ? 'pause' : 'unpause'
      })

      if (response.data.success) {
        toast.success(`Contract ${selectedContract.status === 'Active' ? 'paused' : 'unpaused'} successfully!`)
        setShowPauseModal(false)
        fetchContracts()
      }
    } catch (error: any) {
      console.error('❌ Error toggling pause:', error)
      toast.error(error.response?.data?.message || 'Failed to toggle pause')
    }
  }

  const handleCallFunction = async () => {
    try {
      if (!selectedContract || !selectedFunction) return

            const adminAddress = localStorage.getItem('walletAddress')
      
      const response = await axios.post('/api/admin/contracts/call-function', {
        contractName: selectedContract.name,
        functionName: selectedFunction,
        parameters: Object.values(functionParams), adminAddress
      })

      if (response.data.success) {
        toast.success('Function executed successfully!')
        toast.success(`Result: ${JSON.stringify(response.data.data.result)}`)
        setShowFunctionModal(false)
        setFunctionParams({})
      }
    } catch (error: any) {
      console.error('❌ Error calling function:', error)
      toast.error(error.response?.data?.message || 'Failed to call function')
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard!')
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Active': return 'bg-green-100 text-green-800'
      case 'Paused': return 'bg-yellow-100 text-yellow-800'
      case 'Inactive': return 'bg-gray-100 text-gray-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  return (
    <div className="space-y-6">
      {/* Contract Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {isLoading ? (
          <div className="col-span-2 text-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="text-gray-600 mt-4">Loading contracts...</p>
          </div>
        ) : contracts.length === 0 ? (
          <div className="col-span-2 text-center py-8">
            <p className="text-gray-600">No contracts found</p>
          </div>
        ) : (
          contracts.map((contract) => (
            <Card key={contract.address} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg text-indigo-600">
                    📜 {contract.name}
                  </CardTitle>
                  <Badge className={getStatusColor(contract.status)}>
                    {contract.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Address:</span>
                    <div className="flex items-center gap-2">
                      <code className="text-xs bg-gray-100 px-2 py-1 rounded">
                        {contract.address.slice(0, 10)}...{contract.address.slice(-8)}
                      </code>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => copyToClipboard(contract.address)}
                      >
                        📋
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Network:</span>
                    <span className="text-sm font-medium">{contract.network}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Deployed:</span>
                    <span className="text-sm">{new Date(contract.deploymentDate).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Transactions:</span>
                    <span className="text-sm font-bold">{contract.totalTxns.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Balance:</span>
                    <span className="text-sm font-medium">{contract.balance} ETH</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-4 border-t">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleViewState(contract)}
                  >
                    🔍 View State
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className={contract.status === 'Active' ? 'border-yellow-500 text-yellow-600' : 'border-green-500 text-green-600'}
                    onClick={() => handlePauseToggle(contract)}
                  >
                    {contract.status === 'Active' ? '⏸️ Pause' : '▶️ Unpause'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedContract(contract)
                      setShowFunctionModal(true)
                    }}
                  >
                    ⚙️ Call Function
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => window.location.href = `/dashboard/admin/events?contract=${contract.address}`}
                  >
                    📊 View Events
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => window.open(`https://etherscan.io/address/${contract.address}`, '_blank')}
                  >
                    🔗 Etherscan
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-purple-500 text-purple-600"
                    onClick={() => toast.success('Upgrade feature available for proxy contracts')}
                  >
                    🔄 Upgrade
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* View State Modal */}
      <Dialog open={showStateModal} onOpenChange={setShowStateModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Contract State: {selectedContract?.name}</DialogTitle>
          </DialogHeader>
          {contractState && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {contractState.totalDonors !== undefined && (
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Total Donors</p>
                    <p className="text-2xl font-bold text-blue-600">{contractState.totalDonors}</p>
                  </div>
                )}
                {contractState.totalRequests !== undefined && (
                  <div className="bg-green-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Total Requests</p>
                    <p className="text-2xl font-bold text-green-600">{contractState.totalRequests}</p>
                  </div>
                )}
                {contractState.totalEHRRecords !== undefined && (
                  <div className="bg-purple-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">EHR Records</p>
                    <p className="text-2xl font-bold text-purple-600">{contractState.totalEHRRecords}</p>
                  </div>
                )}
                <div className={`p-4 rounded-lg ${contractState.paused ? 'bg-red-50' : 'bg-green-50'}`}>
                  <p className="text-sm text-gray-600">Status</p>
                  <p className={`text-2xl font-bold ${contractState.paused ? 'text-red-600' : 'text-green-600'}`}>
                    {contractState.paused ? 'Paused' : 'Active'}
                  </p>
                </div>
              </div>

              {contractState.admins && contractState.admins.length > 0 && (
                <div className="bg-gray-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600 mb-2">Admins:</p>
                  <div className="space-y-1">
                    {contractState.admins.map((admin, index) => (
                      <code key={index} className="block text-xs bg-white px-2 py-1 rounded">
                        {admin}
                      </code>
                    ))}
                  </div>
                </div>
              )}

              <Button onClick={() => setShowStateModal(false)} className="w-full">
                Close
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Pause/Unpause Confirmation Modal */}
      <Dialog open={showPauseModal} onOpenChange={setShowPauseModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedContract?.status === 'Active' ? '⏸️ Pause' : '▶️ Unpause'} Contract
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <p className="text-yellow-800 text-sm">
                ⚠️ {selectedContract?.status === 'Active' 
                  ? 'Pausing will halt all contract functions. Users will not be able to interact with this contract.'
                  : 'Unpausing will restore all contract functions. Users will be able to interact normally.'}
              </p>
            </div>
            <p className="text-sm text-gray-600">
              Contract: <strong>{selectedContract?.name}</strong>
            </p>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => setShowPauseModal(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={confirmPauseToggle}
                className={selectedContract?.status === 'Active' ? 'flex-1 bg-yellow-600 hover:bg-yellow-700' : 'flex-1 bg-green-600 hover:bg-green-700'}
              >
                Confirm {selectedContract?.status === 'Active' ? 'Pause' : 'Unpause'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Call Function Modal */}
      <Dialog open={showFunctionModal} onOpenChange={setShowFunctionModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Call Admin Function</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Function</Label>
              <Select value={selectedFunction} onValueChange={setSelectedFunction}>
                <SelectTrigger>
                  <SelectValue placeholder="Select function" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="grantRole">Grant Role</SelectItem>
                  <SelectItem value="revokeRole">Revoke Role</SelectItem>
                  <SelectItem value="updateDonorStatus">Update Donor Status</SelectItem>
                  <SelectItem value="emergencyWithdraw">Emergency Withdraw</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {selectedFunction === 'grantRole' && (
              <>
                <div>
                  <Label>Address</Label>
                  <Input
                    placeholder="0x..."
                    value={functionParams.address || ''}
                    onChange={(e) => setFunctionParams({ ...functionParams, address: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Role</Label>
                  <Input
                    placeholder="ADMIN_ROLE"
                    value={functionParams.role || ''}
                    onChange={(e) => setFunctionParams({ ...functionParams, role: e.target.value })}
                  />
                </div>
              </>
            )}

            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-600">
                ℹ️ This will execute a transaction on the blockchain. Make sure you have enough gas.
              </p>
            </div>

            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setShowFunctionModal(false)} className="flex-1">
                Cancel
              </Button>
              <Button onClick={handleCallFunction} className="flex-1 bg-indigo-600 hover:bg-indigo-700">
                Execute
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ===================== FEATURE 7: NOTIFICATION MANAGEMENT =====================

interface NotificationData {
  _id: string
  notificationId: string
  subject: string
  message: string
  recipientType: string
  sentTo: number
  sentDate: string
  deliveryStatus: {
    delivered: number
    failed: number
  }
}

export function NotificationManagement() {
  const [recipientType, setRecipientType] = useState('all')
  const [specificAddress, setSpecificAddress] = useState('')
  const [notificationType, setNotificationType] = useState('info')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [sendEmail, setSendEmail] = useState(false)
  const [sendPush, setSendPush] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [notifications, setNotifications] = useState<NotificationData[]>([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [selectedNotification, setSelectedNotification] = useState<NotificationData | null>(null)

  useEffect(() => {
    fetchNotificationHistory()
  }, [currentPage])

  const fetchNotificationHistory = async () => {
    try {
      setIsLoadingHistory(true)
      const response = await axios.get(`/api/admin/notifications/history?page=${currentPage}&limit=10`, {
      })

      if (response.data.success) {
        setNotifications(response.data.data.notifications)
      }
    } catch (error: any) {
      console.error('❌ Error fetching notification history:', error)
      toast.error(error.response?.data?.message || 'Failed to fetch notification history')
    } finally {
      setIsLoadingHistory(false)
    }
  }

  const handleSendNotification = async () => {
    try {
      if (!subject || !message) {
        toast.error('Please fill in subject and message')
        return
      }

      if (recipientType === 'specific' && !specificAddress) {
        toast.error('Please enter a wallet address')
        return
      }

      setIsSending(true)
      const adminAddress = localStorage.getItem('walletAddress')

      const response = await axios.post('/api/admin/notifications/send', {
        recipientType,
        recipients: recipientType === 'specific' ? [specificAddress] : [],
        notificationType,
        subject,
        message,
        sendEmail,
        sendPush,
        adminAddress
      })

      if (response.data.success) {
        toast.success(`Notification sent successfully to ${response.data.data.sentCount} users!`)
        // Reset form
        setSubject('')
        setMessage('')
        setSpecificAddress('')
        setSendEmail(false)
        setSendPush(false)
        // Refresh history
        fetchNotificationHistory()
      }
    } catch (error: any) {
      console.error('❌ Error sending notification:', error)
      toast.error(error.response?.data?.message || 'Failed to send notification')
    } finally {
      setIsSending(false)
    }
  }

  const handleViewDetails = async (notification: NotificationData) => {
    setSelectedNotification(notification)
    setShowDetailsModal(true)
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'info': return 'bg-blue-100 text-blue-800'
      case 'warning': return 'bg-yellow-100 text-yellow-800'
      case 'success': return 'bg-green-100 text-green-800'
      case 'error': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  return (
    <div className="space-y-6">
      {/* Send Notification Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl text-[#0B1E3D]">📧 Send Notification</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Recipient Type</Label>
              <Select value={recipientType} onValueChange={setRecipientType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select recipients" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Users</SelectItem>
                  <SelectItem value="patients">All Patients</SelectItem>
                  <SelectItem value="doctors">All Doctors</SelectItem>
                  <SelectItem value="specific">Specific User</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Notification Type</Label>
              <Select value={notificationType} onValueChange={setNotificationType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="info">ℹ️ Info</SelectItem>
                  <SelectItem value="warning">⚠️ Warning</SelectItem>
                  <SelectItem value="success">✅ Success</SelectItem>
                  <SelectItem value="error">❌ Error</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {recipientType === 'specific' && (
            <div>
              <Label>Wallet Address</Label>
              <Input
                placeholder="0x..."
                value={specificAddress}
                onChange={(e) => setSpecificAddress(e.target.value)}
              />
            </div>
          )}

          <div>
            <Label>Subject</Label>
            <Input
              placeholder="Enter notification subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          <div>
            <Label>Message</Label>
            <textarea
              className="w-full h-32 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter notification message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={sendEmail}
                onCheckedChange={(checked) => setSendEmail(checked as boolean)}
              />
              <span className="text-sm">📧 Send Email</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={sendPush}
                onCheckedChange={(checked) => setSendPush(checked as boolean)}
              />
              <span className="text-sm">🔔 Send Push Notification</span>
            </label>
          </div>

          <Button
            onClick={handleSendNotification}
            disabled={isSending}
            className="w-full bg-blue-600 hover:bg-blue-700"
          >
            {isSending ? 'Sending...' : '📤 Send Notification'}
          </Button>
        </CardContent>
      </Card>

      {/* Notification History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl text-[#0B1E3D]">📋 Notification History</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoadingHistory ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
              <p className="text-gray-600 mt-4">Loading notifications...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-600">No notifications sent yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Sent To</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Delivered</TableHead>
                    <TableHead>Failed</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {notifications.map((notification) => (
                    <TableRow key={notification._id}>
                      <TableCell className="font-medium">{notification.subject}</TableCell>
                      <TableCell>{notification.sentTo} users</TableCell>
                      <TableCell>{new Date(notification.sentDate).toLocaleString()}</TableCell>
                      <TableCell>
                        <Badge className="bg-green-100 text-green-800">
                          {notification.deliveryStatus.delivered}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className="bg-red-100 text-red-800">
                          {notification.deliveryStatus.failed}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleViewDetails(notification)}
                        >
                          View Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Pagination */}
          <div className="flex justify-center gap-2 mt-4">
            <Button
              variant="outline"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            <span className="py-2 px-4">Page {currentPage}</span>
            <Button
              variant="outline"
              onClick={() => setCurrentPage(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Details Modal */}
      <Dialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Notification Details</DialogTitle>
          </DialogHeader>
          {selectedNotification && (
            <div className="space-y-4">
              <div>
                <Label>Subject</Label>
                <p className="text-lg font-semibold">{selectedNotification.subject}</p>
              </div>
              <div>
                <Label>Message</Label>
                <div className="bg-gray-50 p-4 rounded-lg">
                  <p className="whitespace-pre-wrap">{selectedNotification.message}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Sent To</Label>
                  <p className="text-2xl font-bold text-blue-600">{selectedNotification.sentTo}</p>
                </div>
                <div>
                  <Label>Delivered</Label>
                  <p className="text-2xl font-bold text-green-600">{selectedNotification.deliveryStatus.delivered}</p>
                </div>
                <div>
                  <Label>Failed</Label>
                  <p className="text-2xl font-bold text-red-600">{selectedNotification.deliveryStatus.failed}</p>
                </div>
              </div>
              <div>
                <Label>Sent Date</Label>
                <p>{new Date(selectedNotification.sentDate).toLocaleString()}</p>
              </div>
              <Button onClick={() => setShowDetailsModal(false)} className="w-full">
                Close
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ==================== Feature 8: Audit Log Viewer ====================

interface AuditLog {
  _id: string
  logId: string
  user: {
    userId: string
    walletAddress: string
    email?: string
    role: string
  }
  action: string
  resource: string
  resourceId?: string
  details: {
    description: string
    changes?: any
    metadata?: any
  }
  ipAddress?: string
  userAgent?: string
  status: 'success' | 'failure'
  errorMessage?: string
  timestamp: string
}

export function AuditLogViewer() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  
  // Filters
  const [actionFilter, setActionFilter] = useState('all')
  const [resourceFilter, setResourceFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const logsPerPage = 20

  const actionTypes = [
    'CREATE', 'UPDATE', 'DELETE', 'VIEW',
    'PAUSE', 'UNPAUSE', 'CALL_FUNCTION',
    'SEND_NOTIFICATION', 'EXPORT_DATA',
    'UPDATE_CONFIG', 'TEST_CONNECTION',
    'LOGIN', 'LOGOUT', 'ACCESS_DENIED'
  ]

  const resourceTypes = [
    'Contract', 'Notification', 'User', 'Config',
    'AuditLog', 'Dashboard', 'EHR', 'Donor',
    'OrganRequest', 'System'
  ]

  useEffect(() => {
    fetchAuditLogs()
  }, [currentPage, actionFilter, resourceFilter, statusFilter, startDate, endDate])

  const fetchAuditLogs = async () => {
    setIsLoading(true)
    try {
      const params: any = {
        page: currentPage,
        limit: logsPerPage
      }

      if (actionFilter !== 'all') params.action = actionFilter
      if (resourceFilter !== 'all') params.resource = resourceFilter
      if (statusFilter !== 'all') params.status = statusFilter
      if (startDate) params.startDate = startDate
      if (endDate) params.endDate = endDate
      if (searchQuery) params.search = searchQuery

      const response = await axios.get('/api/admin/audit-logs', { params })
      
      if (response.data.success) {
        setLogs(response.data.data.logs)
        setTotalPages(response.data.data.pagination.totalPages)
        setTotal(response.data.data.pagination.total)
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to fetch audit logs')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSearch = () => {
    setCurrentPage(1)
    fetchAuditLogs()
  }

  const handleViewDetails = async (log: AuditLog) => {
    try {
      const response = await axios.get(`/api/admin/audit-logs/${log._id}`)
      if (response.data.success) {
        setSelectedLog(response.data.data)
        setShowDetailsModal(true)
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to fetch log details')
    }
  }

  const handleExportCSV = async () => {
    try {
      const params: any = {}
      if (actionFilter !== 'all') params.action = actionFilter
      if (resourceFilter !== 'all') params.resource = resourceFilter
      if (statusFilter !== 'all') params.status = statusFilter
      if (startDate) params.startDate = startDate
      if (endDate) params.endDate = endDate

      const response = await axios.get('/api/admin/audit-logs/export/csv', {
        params,
        responseType: 'blob'
      })

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `audit-logs-${Date.now()}.csv`)
      document.body.appendChild(link)
      link.click()
      link.remove()

      toast.success('Audit logs exported successfully')
    } catch (error: any) {
      toast.error('Failed to export audit logs')
    }
  }

  const clearFilters = () => {
    setActionFilter('all')
    setResourceFilter('all')
    setStatusFilter('all')
    setStartDate('')
    setEndDate('')
    setSearchQuery('')
    setCurrentPage(1)
  }

  const getActionColor = (action: string) => {
    const colorMap: Record<string, string> = {
      CREATE: 'bg-green-100 text-green-800',
      UPDATE: 'bg-blue-100 text-blue-800',
      DELETE: 'bg-red-100 text-red-800',
      VIEW: 'bg-gray-100 text-gray-800',
      PAUSE: 'bg-yellow-100 text-yellow-800',
      UNPAUSE: 'bg-green-100 text-green-800',
      SEND_NOTIFICATION: 'bg-purple-100 text-purple-800',
      EXPORT_DATA: 'bg-indigo-100 text-indigo-800',
      LOGIN: 'bg-teal-100 text-teal-800',
      ACCESS_DENIED: 'bg-red-100 text-red-800'
    }
    return colorMap[action] || 'bg-gray-100 text-gray-800'
  }

  return (
    <div className="space-y-6">
      {/* Header with Export */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">📝 Audit Log Viewer</h2>
          <p className="text-muted-foreground">Track all administrative actions and system events</p>
        </div>
        <Button onClick={handleExportCSV} className="bg-green-600 hover:bg-green-700">
          📥 Export to CSV
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>🔍 Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <Label>Action Type</Label>
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Select action" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  {actionTypes.map(action => (
                    <SelectItem key={action} value={action}>{action}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Resource Type</Label>
              <Select value={resourceFilter} onValueChange={setResourceFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Select resource" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Resources</SelectItem>
                  {resourceTypes.map(resource => (
                    <SelectItem key={resource} value={resource}>{resource}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="success">Success</SelectItem>
                  <SelectItem value="failure">Failure</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <Label>Start Date</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div>
              <Label>End Date</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="mb-4">
            <Label>Search Description</Label>
            <div className="flex gap-2">
              <Input
                placeholder="Search in log descriptions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              />
              <Button onClick={handleSearch}>Search</Button>
            </div>
          </div>

          <div className="flex gap-2">
            <Button onClick={fetchAuditLogs} variant="outline">
              Apply Filters
            </Button>
            <Button onClick={clearFilters} variant="ghost">
              Clear All
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-muted-foreground mb-2">Total Logs</p>
              <p className="text-3xl font-bold">{total}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-muted-foreground mb-2">Filtered Results</p>
              <p className="text-3xl font-bold">{logs.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-muted-foreground mb-2">Current Page</p>
              <p className="text-3xl font-bold">{currentPage} / {totalPages}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-muted-foreground mb-2">Failures</p>
              <p className="text-3xl font-bold text-red-600">
                {logs.filter(l => l.status === 'failure').length}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Audit Logs Table */}
      <Card>
        <CardHeader>
          <CardTitle>Audit Logs</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">
              <p>Loading audit logs...</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No audit logs found</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Resource</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log._id}>
                      <TableCell className="font-mono text-sm">
                        {new Date(log.timestamp).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <p className="font-medium">{log.user.role}</p>
                          <p className="text-muted-foreground text-xs truncate max-w-[150px]">
                            {log.user.walletAddress}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={getActionColor(log.action)}>
                          {log.action}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{log.resource}</Badge>
                      </TableCell>
                      <TableCell className="max-w-[300px] truncate">
                        {log.details.description}
                      </TableCell>
                      <TableCell>
                        {log.status === 'success' ? (
                          <Badge className="bg-green-100 text-green-800">✓ Success</Badge>
                        ) : (
                          <Badge className="bg-red-100 text-red-800">✗ Failure</Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {log.ipAddress || 'N/A'}
                      </TableCell>
                      <TableCell>
                        <Button
                          onClick={() => handleViewDetails(log)}
                          size="sm"
                          variant="outline"
                        >
                          View Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              <div className="flex justify-between items-center mt-4">
                <div className="text-sm text-muted-foreground">
                  Showing {((currentPage - 1) * logsPerPage) + 1} - {Math.min(currentPage * logsPerPage, total)} of {total} logs
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    variant="outline"
                  >
                    Previous
                  </Button>
                  <Button
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    variant="outline"
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Details Modal */}
      <Dialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>📋 Audit Log Details</DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Log ID</Label>
                  <p className="font-mono text-sm">{selectedLog.logId}</p>
                </div>
                <div>
                  <Label>Timestamp</Label>
                  <p>{new Date(selectedLog.timestamp).toLocaleString()}</p>
                </div>
              </div>

              <div>
                <Label>User Information</Label>
                <div className="bg-gray-50 p-4 rounded-lg space-y-2">
                  <p><strong>Role:</strong> {selectedLog.user.role}</p>
                  <p><strong>Wallet:</strong> <span className="font-mono text-sm">{selectedLog.user.walletAddress}</span></p>
                  {selectedLog.user.email && <p><strong>Email:</strong> {selectedLog.user.email}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Action</Label>
                  <Badge className={getActionColor(selectedLog.action)}>
                    {selectedLog.action}
                  </Badge>
                </div>
                <div>
                  <Label>Resource</Label>
                  <Badge variant="outline">{selectedLog.resource}</Badge>
                </div>
              </div>

              {selectedLog.resourceId && (
                <div>
                  <Label>Resource ID</Label>
                  <p className="font-mono text-sm">{selectedLog.resourceId}</p>
                </div>
              )}

              <div>
                <Label>Description</Label>
                <p className="bg-gray-50 p-4 rounded-lg">{selectedLog.details.description}</p>
              </div>

              {selectedLog.details.changes && (
                <div>
                  <Label>Changes</Label>
                  <pre className="bg-gray-50 p-4 rounded-lg text-sm overflow-x-auto">
                    {JSON.stringify(selectedLog.details.changes, null, 2)}
                  </pre>
                </div>
              )}

              {selectedLog.details.metadata && (
                <div>
                  <Label>Metadata</Label>
                  <pre className="bg-gray-50 p-4 rounded-lg text-sm overflow-x-auto">
                    {JSON.stringify(selectedLog.details.metadata, null, 2)}
                  </pre>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>IP Address</Label>
                  <p className="font-mono">{selectedLog.ipAddress || 'N/A'}</p>
                </div>
                <div>
                  <Label>Status</Label>
                  {selectedLog.status === 'success' ? (
                    <Badge className="bg-green-100 text-green-800">✓ Success</Badge>
                  ) : (
                    <Badge className="bg-red-100 text-red-800">✗ Failure</Badge>
                  )}
                </div>
              </div>

              {selectedLog.errorMessage && (
                <div>
                  <Label>Error Message</Label>
                  <p className="bg-red-50 text-red-800 p-4 rounded-lg">{selectedLog.errorMessage}</p>
                </div>
              )}


              {selectedLog.userAgent && (
                <div>
                  <Label>User Agent</Label>
                  <p className="text-sm text-muted-foreground">{selectedLog.userAgent}</p>
                </div>
              )}

              <Button onClick={() => setShowDetailsModal(false)} className="w-full">
                Close
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ==================== Feature 9: System Configuration ====================

export function SystemConfiguration() {
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [activeTab, setActiveTab] = useState('blockchain')
  
  // Configuration states
  const [blockchainConfig, setBlockchainConfig] = useState<any>({})
  const [securityConfig, setSecurityConfig] = useState<any>({})
  const [notificationsConfig, setNotificationsConfig] = useState<any>({})
  const [platformConfig, setPlatformConfig] = useState<any>({})

  // Test results
  const [testResults, setTestResults] = useState<any>({})

  useEffect(() => {
    fetchAllConfig()
  }, [])

  const fetchAllConfig = async () => {
    setIsLoading(true)
    try {
      const response = await axios.get('/api/admin/config')
      if (response.data.success) {
        const { blockchain, security, notifications, platform } = response.data.data
        setBlockchainConfig(blockchain || {})
        setSecurityConfig(security || {})
        setNotificationsConfig(notifications || {})
        setPlatformConfig(platform || {})
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to fetch configuration')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async (category: string, config: any) => {
    setIsSaving(true)
    try {
      const response = await axios.put(`/api/admin/config/${category}`, {
        settings: config
      })
      
      if (response.data.success) {
        toast.success('Configuration saved successfully')
        await fetchAllConfig() // Refresh
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to save configuration')
    } finally {
      setIsSaving(false)
    }
  }

  const handleTestEmail = async () => {
    const testEmail = prompt('Enter email address to send test email:')
    if (!testEmail) return

    try {
      const response = await axios.post('/api/admin/config/test/email', {
        testEmail
      })
      
      if (response.data.success) {
        toast.success(response.data.message)
        setTestResults((prev: any) => ({ ...prev, email: 'success' }))
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Email test failed')
      setTestResults((prev: any) => ({ ...prev, email: 'failure' }))
    }
  }

  const handleTestBlockchain = async () => {
    try {
      const response = await axios.post('/api/admin/config/test/blockchain')
      
      if (response.data.success) {
        toast.success('Blockchain connection successful!')
        setTestResults((prev: any) => ({ 
          ...prev, 
          blockchain: 'success',
          blockchainData: response.data.data
        }))
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Blockchain test failed')
      setTestResults((prev: any) => ({ ...prev, blockchain: 'failure' }))
    }
  }

  const handleReset = async (category: string) => {
    if (!confirm(`Are you sure you want to reset ${category} configuration to defaults?`)) {
      return
    }

    try {
      const response = await axios.post(`/api/admin/config/reset/${category}`)
      
      if (response.data.success) {
        toast.success('Configuration reset to defaults')
        await fetchAllConfig()
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to reset configuration')
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <p>Loading configuration...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold">⚙️ System Configuration</h2>
        <p className="text-muted-foreground">Manage platform-wide settings and configurations</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        <button
          onClick={() => setActiveTab('blockchain')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === 'blockchain'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          🔗 Blockchain
        </button>
        <button
          onClick={() => setActiveTab('security')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === 'security'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          🔒 Security
        </button>
        <button
          onClick={() => setActiveTab('notifications')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === 'notifications'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          📧 Notifications
        </button>
        <button
          onClick={() => setActiveTab('platform')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === 'platform'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          🌐 Platform
        </button>
      </div>

      {/* Blockchain Configuration */}
      {activeTab === 'blockchain' && (
        <Card>
          <CardHeader>
            <CardTitle>Blockchain Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Provider URL</Label>
                <Input
                  value={blockchainConfig.providerUrl || ''}
                  onChange={(e) => setBlockchainConfig({ ...blockchainConfig, providerUrl: e.target.value })}
                  placeholder="http://localhost:7545"
                />
              </div>
              <div>
                <Label>Network ID</Label>
                <Input
                  type="number"
                  value={blockchainConfig.networkId || ''}
                  onChange={(e) => setBlockchainConfig({ ...blockchainConfig, networkId: parseInt(e.target.value) })}
                />
              </div>
              <div>
                <Label>Gas Limit</Label>
                <Input
                  type="number"
                  value={blockchainConfig.gasLimit || ''}
                  onChange={(e) => setBlockchainConfig({ ...blockchainConfig, gasLimit: parseInt(e.target.value) })}
                />
              </div>
              <div>
                <Label>Confirmations</Label>
                <Input
                  type="number"
                  value={blockchainConfig.confirmations || ''}
                  onChange={(e) => setBlockchainConfig({ ...blockchainConfig, confirmations: parseInt(e.target.value) })}
                />
              </div>
            </div>

            <div>
              <Label className="mb-2 block">Contract Addresses</Label>
              <div className="grid grid-cols-1 gap-3">
                {blockchainConfig.contracts && Object.entries(blockchainConfig.contracts).map(([name, address]) => (
                  <div key={name} className="flex items-center gap-2">
                    <Label className="w-40">{name}</Label>
                    <Input
                      className="font-mono text-sm"
                      value={address as string}
                      onChange={(e) => setBlockchainConfig({
                        ...blockchainConfig,
                        contracts: { ...blockchainConfig.contracts, [name]: e.target.value }
                      })}
                      placeholder="0x..."
                    />
                  </div>
                ))}
              </div>
            </div>

            {testResults.blockchainData && (
              <div className="bg-green-50 p-4 rounded-lg">
                <p className="font-medium text-green-800 mb-2">✅ Connection Successful</p>
                <div className="text-sm space-y-1">
                  <p><strong>Block Number:</strong> {testResults.blockchainData.blockNumber}</p>
                  <p><strong>Network ID:</strong> {testResults.blockchainData.networkId}</p>
                  <p><strong>Network Name:</strong> {testResults.blockchainData.networkName}</p>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Button onClick={handleTestBlockchain}>
                🧪 Test Connection
              </Button>
              <Button onClick={() => handleSave('blockchain', blockchainConfig)} disabled={isSaving}>
                💾 Save Configuration
              </Button>
              <Button onClick={() => handleReset('blockchain')} variant="outline">
                🔄 Reset to Defaults
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Security Configuration */}
      {activeTab === 'security' && (
        <Card>
          <CardHeader>
            <CardTitle>Security Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>JWT Expires In</Label>
                <Input
                  value={securityConfig.jwtExpiresIn || ''}
                  onChange={(e) => setSecurityConfig({ ...securityConfig, jwtExpiresIn: e.target.value })}
                  placeholder="7d"
                />
                <p className="text-xs text-muted-foreground mt-1">Format: 7d, 24h, 60m</p>
              </div>
              <div>
                <Label>Bcrypt Rounds</Label>
                <Input
                  type="number"
                  value={securityConfig.bcryptRounds || ''}
                  onChange={(e) => setSecurityConfig({ ...securityConfig, bcryptRounds: parseInt(e.target.value) })}
                />
              </div>
              <div>
                <Label>Max Login Attempts</Label>
                <Input
                  type="number"
                  value={securityConfig.maxLoginAttempts || ''}
                  onChange={(e) => setSecurityConfig({ ...securityConfig, maxLoginAttempts: parseInt(e.target.value) })}
                />
              </div>
              <div>
                <Label>Lockout Duration (ms)</Label>
                <Input
                  type="number"
                  value={securityConfig.lockoutDuration || ''}
                  onChange={(e) => setSecurityConfig({ ...securityConfig, lockoutDuration: parseInt(e.target.value) })}
                />
                <p className="text-xs text-muted-foreground mt-1">900000 = 15 minutes</p>
              </div>
            </div>

            <div>
              <Label>Session Timeout (ms)</Label>
              <Input
                type="number"
                value={securityConfig.sessionTimeout || ''}
                onChange={(e) => setSecurityConfig({ ...securityConfig, sessionTimeout: parseInt(e.target.value) })}
              />
              <p className="text-xs text-muted-foreground mt-1">3600000 = 1 hour</p>
            </div>

            {securityConfig.rateLimiting && (
              <div>
                <Label className="mb-2 block">Rate Limiting</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={securityConfig.rateLimiting.enabled}
                      onCheckedChange={(checked) => setSecurityConfig({
                        ...securityConfig,
                        rateLimiting: { ...securityConfig.rateLimiting, enabled: checked }
                      })}
                    />
                    <Label>Enable Rate Limiting</Label>
                  </div>
                  <div>
                    <Label>Max Requests</Label>
                    <Input
                      type="number"
                      value={securityConfig.rateLimiting.maxRequests || ''}
                      onChange={(e) => setSecurityConfig({
                        ...securityConfig,
                        rateLimiting: { ...securityConfig.rateLimiting, maxRequests: parseInt(e.target.value) }
                      })}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Button onClick={() => handleSave('security', securityConfig)} disabled={isSaving}>
                💾 Save Configuration
              </Button>
              <Button onClick={() => handleReset('security')} variant="outline">
                🔄 Reset to Defaults
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Notifications Configuration */}
      {activeTab === 'notifications' && (
        <Card>
          <CardHeader>
            <CardTitle>Notifications Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Email Settings */}
            <div>
              <h3 className="font-medium mb-4">📧 Email Settings</h3>
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={notificationsConfig.email?.enabled}
                    onCheckedChange={(checked) => setNotificationsConfig({
                      ...notificationsConfig,
                      email: { ...notificationsConfig.email, enabled: checked }
                    })}
                  />
                  <Label>Enable Email Notifications</Label>
                </div>

                {notificationsConfig.email?.smtp && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>SMTP Host</Label>
                      <Input
                        value={notificationsConfig.email.smtp.host || ''}
                        onChange={(e) => setNotificationsConfig({
                          ...notificationsConfig,
                          email: {
                            ...notificationsConfig.email,
                            smtp: { ...notificationsConfig.email.smtp, host: e.target.value }
                          }
                        })}
                      />
                    </div>
                    <div>
                      <Label>SMTP Port</Label>
                      <Input
                        type="number"
                        value={notificationsConfig.email.smtp.port || ''}
                        onChange={(e) => setNotificationsConfig({
                          ...notificationsConfig,
                          email: {
                            ...notificationsConfig.email,
                            smtp: { ...notificationsConfig.email.smtp, port: parseInt(e.target.value) }
                          }
                        })}
                      />
                    </div>
                    <div>
                      <Label>SMTP User</Label>
                      <Input
                        value={notificationsConfig.email.smtp.auth?.user || ''}
                        onChange={(e) => setNotificationsConfig({
                          ...notificationsConfig,
                          email: {
                            ...notificationsConfig.email,
                            smtp: {
                              ...notificationsConfig.email.smtp,
                              auth: { ...notificationsConfig.email.smtp.auth, user: e.target.value }
                            }
                          }
                        })}
                      />
                    </div>
                    <div>
                      <Label>From Address</Label>
                      <Input
                        value={notificationsConfig.email?.from || ''}
                        onChange={(e) => setNotificationsConfig({
                          ...notificationsConfig,
                          email: { ...notificationsConfig.email, from: e.target.value }
                        })}
                      />
                    </div>
                  </div>
                )}

                <Button onClick={handleTestEmail} variant="outline">
                  🧪 Test Email Configuration
                </Button>
              </div>
            </div>

            {/* Push Notifications */}
            <div>
              <h3 className="font-medium mb-4">🔔 Push Notifications</h3>
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={notificationsConfig.push?.enabled}
                  onCheckedChange={(checked) => setNotificationsConfig({
                    ...notificationsConfig,
                    push: { ...notificationsConfig.push, enabled: checked }
                  })}
                />
                <Label>Enable Push Notifications</Label>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Push notifications require Firebase configuration in .env
              </p>
            </div>

            <div className="flex gap-2">
              <Button onClick={() => handleSave('notifications', notificationsConfig)} disabled={isSaving}>
                💾 Save Configuration
              </Button>
              <Button onClick={() => handleReset('notifications')} variant="outline">
                🔄 Reset to Defaults
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Platform Configuration */}
      {activeTab === 'platform' && (
        <Card>
          <CardHeader>
            <CardTitle>Platform Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Platform Name</Label>
                <Input
                  value={platformConfig.name || ''}
                  onChange={(e) => setPlatformConfig({ ...platformConfig, name: e.target.value })}
                />
              </div>
              <div>
                <Label>Version</Label>
                <Input
                  value={platformConfig.version || ''}
                  onChange={(e) => setPlatformConfig({ ...platformConfig, version: e.target.value })}
                />
              </div>
            </div>

            {platformConfig.maintenance && (
              <div>
                <Label className="mb-2 block">Maintenance Mode</Label>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={platformConfig.maintenance.enabled}
                      onCheckedChange={(checked) => setPlatformConfig({
                        ...platformConfig,
                        maintenance: { ...platformConfig.maintenance, enabled: checked }
                      })}
                    />
                    <Label>Enable Maintenance Mode</Label>
                  </div>
                  <Input
                    placeholder="Maintenance message"
                    value={platformConfig.maintenance.message || ''}
                    onChange={(e) => setPlatformConfig({
                      ...platformConfig,
                      maintenance: { ...platformConfig.maintenance, message: e.target.value }
                    })}
                  />
                </div>
              </div>
            )}

            {platformConfig.features && (
              <div>
                <Label className="mb-2 block">Feature Flags</Label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(platformConfig.features).map(([feature, enabled]) => (
                    <div key={feature} className="flex items-center gap-2">
                      <Checkbox
                        checked={enabled as boolean}
                        onCheckedChange={(checked) => setPlatformConfig({
                          ...platformConfig,
                          features: { ...platformConfig.features, [feature]: checked }
                        })}
                      />
                      <Label>{feature}</Label>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {platformConfig.limits && (
              <div>
                <Label className="mb-2 block">Platform Limits</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label>Max File Size (bytes)</Label>
                    <Input
                      type="number"
                      value={platformConfig.limits.maxFileSize || ''}
                      onChange={(e) => setPlatformConfig({
                        ...platformConfig,
                        limits: { ...platformConfig.limits, maxFileSize: parseInt(e.target.value) }
                      })}
                    />
                    <p className="text-xs text-muted-foreground mt-1">10485760 = 10MB</p>
                  </div>
                  <div>
                    <Label>Max Files Per Upload</Label>
                    <Input
                      type="number"
                      value={platformConfig.limits.maxFilesPerUpload || ''}
                      onChange={(e) => setPlatformConfig({
                        ...platformConfig,
                        limits: { ...platformConfig.limits, maxFilesPerUpload: parseInt(e.target.value) }
                      })}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Button onClick={() => handleSave('platform', platformConfig)} disabled={isSaving}>
                💾 Save Configuration
              </Button>
              <Button onClick={() => handleReset('platform')} variant="outline">
                🔄 Reset to Defaults
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

