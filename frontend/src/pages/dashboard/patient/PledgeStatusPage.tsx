import { useState, useEffect } from 'react'
import { MyPledgeStatus } from '@/components/patient/MyPledgeStatus'
import { useWalletStore } from '@/store/walletStore'
import { Donor, DonorStatus, BloodType, OrganType } from '@/types'
import { Card, CardContent } from '@/components/ui/card'
import { Loader2 } from 'lucide-react'
import { apiService } from '@/services/api'

export function PledgeStatusPage() {
  const { address } = useWalletStore()
  const [pledges, setPledges] = useState<Donor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>('')

  useEffect(() => {
    const fetchPledges = async () => {
      if (!address) {
        setLoading(false)
        return
      }
      
      try {
        setLoading(true)
        setError('')
        
        console.log('🔍 Fetching pledges for:', address)
        
        // Call backend API
        const response = await apiService.getDonorPledge(address)
        
        console.log('📦 API Response:', response)
        
        if (response.success && response.data) {
          // Handle both single pledge and array of pledges
          const pledgeData = Array.isArray(response.data) ? response.data : [response.data]
          
          console.log('✅ Mapping pledge data:', pledgeData)
          
          const mappedPledges = pledgeData.map((pledge: any) => ({
            id: pledge.pledgeId,
            donorId: pledge.donorId,
            walletAddress: pledge.donorAddress,
            name: pledge.name,
            age: pledge.age,
            bloodType: pledge.bloodType as BloodType,
            organs: pledge.organs as OrganType[],
            medicalHistory: 'Encrypted medical history',
            // Backend returns lowercase status: 'verified', 'pending', 'revoked'
            status: pledge.status === 'verified' ? DonorStatus.VERIFIED : 
                    pledge.status === 'revoked' ? DonorStatus.REVOKED :
                    DonorStatus.PENDING,
            isActive: pledge.isActive !== undefined ? pledge.isActive : pledge.status !== 'revoked',
            createdAt: pledge.createdAt,
            verificationDate: pledge.verifiedAt || pledge.verificationDate,
            verifiedBy: pledge.verifiedBy,
            rejectionReason: pledge.rejectionReason || pledge.verificationNotes
          }))
          
          setPledges(mappedPledges)
          console.log('✅ Pledges state updated:', mappedPledges.length, 'pledge(s)')
        } else {
          console.log('ℹ️ No pledges found for this address')
          setPledges([])
        }
        
        setLoading(false)
      } catch (error: any) {
        console.error('❌ Error fetching pledges:', error)
        console.error('Error details:', {
          message: error.message,
          stack: error.stack
        })
        setError(error.message || 'Failed to load pledges')
        setPledges([])
        setLoading(false)
      }
    }

    fetchPledges()
  }, [address])

  const handleRevoke = async (pledgeId: string) => {
    if (!address) return
    
    try {
      console.log('🔄 Revoking pledge:', pledgeId)
      
      // Call backend API
      const response = await apiService.revokeDonorPledge(pledgeId, address)
      
      if (response.success) {
        setPledges(prev => prev.map(p => 
          p.id === pledgeId 
            ? { ...p, status: DonorStatus.REVOKED, isActive: false } 
            : p
        ))
        alert('✅ Pledge revoked successfully!')
      } else {
        throw new Error(response.message || 'Failed to revoke pledge')
      }
    } catch (error: any) {
      console.error('Error revoking pledge:', error)
      alert('❌ Error: ' + (error.message || 'Failed to revoke pledge'))
      throw error
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="text-center">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-blue-500" />
            <p className="text-gray-600">Loading your pledge status...</p>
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
        <h1 className="text-3xl font-bold text-gray-900 mb-2">My Pledge Status</h1>
        <p className="text-gray-600">
          Track the status of your organ donor pledges and manage your commitments.
        </p>
        {pledges.length > 0 && (
          <p className="text-sm text-blue-600 mt-2">
            📊 You have {pledges.length} pledge{pledges.length > 1 ? 's' : ''} on record
          </p>
        )}
      </div>

      {pledges.length === 0 ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12">
            <div className="text-center">
              <p className="text-gray-600 mb-2">No pledges found</p>
              <p className="text-sm text-gray-500">You haven't registered as a donor yet.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {pledges.map((pledge, index) => (
            <MyPledgeStatus 
              key={pledge.id} 
              pledge={pledge} 
              onRevoke={() => handleRevoke(pledge.id)}
              pledgeNumber={index + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}
