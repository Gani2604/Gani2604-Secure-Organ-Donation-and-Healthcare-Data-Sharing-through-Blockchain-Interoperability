import { useState, useEffect } from 'react'
import { MyPledgeStatus } from '@/components/patient/MyPledgeStatus'
import { useWalletStore } from '@/store/walletStore'
import { Donor, DonorStatus, BloodType, OrganType } from '@/types'
import { Card, CardContent } from '@/components/ui/card'
import { Loader2 } from 'lucide-react'
import { apiService } from '@/services/api'

export function PledgeStatusPage() {
  const { address } = useWalletStore()
  const [pledge, setPledge] = useState<Donor | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>('')

  useEffect(() => {
    const fetchPledge = async () => {
      if (!address) {
        setLoading(false)
        return
      }
      
      try {
        setLoading(true)
        setError('')
        
        console.log('🔍 Fetching pledge for:', address)
        
        // Call backend API
        const response = await apiService.getDonorPledge(address)
        
        console.log('📦 API Response:', response)
        
        if (response.success && response.data) {
          // Map backend data to frontend Donor type
          console.log('✅ Mapping pledge data:', response.data)
          setPledge({
            id: response.data.pledgeId,
            donorId: response.data.donorId,
            walletAddress: response.data.donorAddress,
            name: response.data.name, // Backend returns 'name', not 'fullName'
            age: response.data.age,
            bloodType: response.data.bloodType as BloodType,
            organs: response.data.organs as OrganType[], // Backend returns 'organs', not 'organsToDonate'
            medicalHistory: 'Encrypted medical history',
            status: response.data.status === 'VERIFIED' ? DonorStatus.VERIFIED : 
                    response.data.status === 'REVOKED' ? DonorStatus.REVOKED :
                    DonorStatus.PENDING,
            isActive: response.data.isActive !== undefined ? response.data.isActive : response.data.status !== 'REVOKED',
            createdAt: response.data.createdAt,
            verificationDate: response.data.verifiedAt || response.data.verificationDate,
            verifiedBy: response.data.verifiedBy
          })
          console.log('✅ Pledge state updated:', response.data.name)
        } else {
          console.log('ℹ️ No pledge found for this address')
          setPledge(null)
        }
        
        setLoading(false)
      } catch (error: any) {
        console.error('❌ Error fetching pledge:', error)
        console.error('Error details:', {
          message: error.message,
          stack: error.stack
        })
        setError(error.message || 'Failed to load pledge')
        setPledge(null)
        setLoading(false)
      }
    }

    fetchPledge()
  }, [address])

  const handleRevoke = async () => {
    if (!pledge || !address) return
    
    try {
      console.log('🔄 Revoking pledge:', pledge.id)
      
      // Call backend API
      const response = await apiService.revokeDonorPledge(pledge.id, address)
      
      if (response.success) {
        setPledge(prev => prev ? { ...prev, status: DonorStatus.REVOKED, isActive: false } : null)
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
          Track the status of your organ donor pledge and manage your commitment.
        </p>
      </div>

      <MyPledgeStatus pledge={pledge} onRevoke={handleRevoke} />
    </div>
  )
}
