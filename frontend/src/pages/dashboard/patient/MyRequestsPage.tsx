import { useState, useEffect } from 'react'
import { MyOrganRequests } from '@/components/patient/MyOrganRequests'
import { useWalletStore } from '@/store/walletStore'
import { OrganRequest, RequestStatus, OrganType, BloodType } from '@/types'
import { Card, CardContent } from '@/components/ui/card'
import { Loader2 } from 'lucide-react'
import { apiService } from '@/services/api'

export function MyRequestsPage() {
  const { address } = useWalletStore()
  const [requests, setRequests] = useState<OrganRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>('')

  useEffect(() => {
    const fetchRequests = async () => {
      if (!address) {
        setLoading(false)
        return
      }
      
      try {
        setLoading(true)
        setError('')
        
        console.log('🔍 Fetching organ requests for:', address)
        
        // Call backend API
        const response = await apiService.getMyOrganRequests(address)
        
        console.log('📦 API Response:', response)
        
        if (response.success && response.data) {
          // Map backend data to frontend OrganRequest type
          const mappedRequests: OrganRequest[] = response.data.map((req: any) => ({
            id: req.id,
            requestId: req.requestId,
            patientAddress: req.patientAddress,
            organType: req.organType as OrganType,
            bloodType: req.bloodType as BloodType,
            urgencyLevel: req.urgencyLevel, // Use numeric urgencyLevel instead of string urgency
            medicalNotes: req.medicalNotes || 'Encrypted - View in secure dashboard',
            status: req.status === 'matched' ? RequestStatus.MATCHED :
                   req.status === 'approved' ? RequestStatus.APPROVED :
                   req.status === 'completed' ? RequestStatus.COMPLETED :
                   req.status === 'cancelled' ? RequestStatus.CANCELLED :
                   RequestStatus.PENDING,
            createdAt: req.createdAt,
            updatedAt: req.updatedAt,
            matchedDonorId: req.matchedDonorId
          }))
          
          console.log('✅ Mapped requests:', mappedRequests)
          setRequests(mappedRequests)
        } else {
          console.log('ℹ️ No requests found or empty response')
          setRequests([])
        }
        
        setLoading(false)
      } catch (error: any) {
        console.error('❌ Error fetching requests:', error)
        console.error('Error details:', {
          message: error.message,
          stack: error.stack
        })
        setError(error.message || 'Failed to load requests')
        setRequests([])
        setLoading(false)
      }
    }

    fetchRequests()
  }, [address])

  const handleViewDetails = (request: OrganRequest) => {
    console.log('View details for request:', request)
    // TODO: Could open a modal with full details
  }

  // Note: Cancel request handler is currently unused in the UI; keep minimal until cancel action is wired.

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="text-center">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-blue-500" />
            <p className="text-gray-600">Loading your requests...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="text-center">
            <p className="text-red-600 mb-2">⚠️ {error}</p>
            <p className="text-gray-500 text-sm">Please try again later</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">My Organ Requests</h1>
        <p className="text-gray-600">
          Track the status of your organ transplant requests and view matches.
        </p>
      </div>

      <MyOrganRequests 
        requests={requests} 
        onViewDetails={handleViewDetails}
      />
    </div>
  )
}
