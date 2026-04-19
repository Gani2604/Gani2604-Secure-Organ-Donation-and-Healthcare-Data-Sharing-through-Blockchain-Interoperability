import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useWallet } from '@/hooks/useWallet'
import { DonorStatus, Donor } from '@/types'

interface MyPledgeStatusProps {
  pledge: Donor | null
  onRevoke: () => void
  pledgeNumber?: number
}

export function MyPledgeStatus({ pledge, onRevoke, pledgeNumber }: MyPledgeStatusProps) {
  const { address } = useWallet()
  const [isRevoking, setIsRevoking] = useState(false)

  const getStatusBadge = (status: DonorStatus) => {
    const variants = {
      [DonorStatus.PENDING]: { variant: 'warning' as const, text: 'Pending Verification', color: 'bg-yellow-100 text-yellow-800' },
      [DonorStatus.VERIFIED]: { variant: 'info' as const, text: 'Verified ✓', color: 'bg-green-100 text-green-800' },
      [DonorStatus.ACTIVE]: { variant: 'success' as const, text: 'Active', color: 'bg-blue-100 text-blue-800' },
      [DonorStatus.INACTIVE]: { variant: 'default' as const, text: 'Inactive', color: 'bg-gray-100 text-gray-800' },
      [DonorStatus.REVOKED]: { variant: 'error' as const, text: 'Rejected ✗', color: 'bg-red-100 text-red-800' }
    }
    
    const config = variants[status]
    return (
      <span className={`px-3 py-1 rounded-full text-sm font-medium ${config.color}`}>
        {config.text}
      </span>
    )
  }

  const handleRevoke = async () => {
    setIsRevoking(true)
    try {
      console.log('🔄 Revoking donor pledge for:', address)
      await onRevoke()
      alert(`✅ Donor pledge revoked for ${address}\n🔗 This creates a Ganache transaction!\n📊 Check Ganache for transaction details.`)
    } catch (error) {
      console.error('Failed to revoke pledge:', error)
      alert('❌ Failed to revoke pledge. Please try again.')
    } finally {
      setIsRevoking(false)
    }
  }

  if (!pledge) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-gray-600 flex items-center">
            📋 My Pledge Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <div className="text-gray-400 text-lg mb-2">No active pledge found</div>
            <p className="text-sm text-gray-500">You haven't registered as a donor yet.</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full border-2">
      <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50">
        <CardTitle className="text-xl flex items-center justify-between">
          <span className="text-blue-900">
            {pledgeNumber ? `📋 Pledge #${pledgeNumber}` : '📋 My Pledge'} - {pledge.name}
          </span>
          {getStatusBadge(pledge.status)}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 mt-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-600">Name</label>
            <p className="text-lg">{pledge.name}</p>
          </div>
          
          <div>
            <label className="text-sm font-medium text-gray-600">Age</label>
            <p className="text-lg">{pledge.age} years</p>
          </div>
          
          <div>
            <label className="text-sm font-medium text-gray-600">Blood Type</label>
            <p className="text-lg">{(() => {
              if (!pledge?.bloodType) return 'Unknown';
              const bloodType = String(pledge.bloodType);
              return bloodType.includes('_') ? bloodType.replace(/_/g, ' ') : bloodType;
            })()}</p>
          </div>
          
          <div>
            <label className="text-sm font-medium text-gray-600">Donor ID</label>
            <p className="text-lg font-mono">#{pledge.donorId}</p>
          </div>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-600 block mb-2">Pledged Organs</label>
          <div className="flex flex-wrap gap-2">
            {pledge.organs && Array.isArray(pledge.organs) && pledge.organs.length > 0 ? (
              pledge.organs.map((organ, index) => {
                const organStr = typeof organ === 'string' ? organ : String(organ);
                return (
                  <span key={`${organStr}-${index}`} className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm">
                    {organStr.replace(/_/g, ' ')}
                  </span>
                );
              })
            ) : (
              <p className="text-sm text-gray-500">No organs specified</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-600">Registration Date</label>
            <p className="text-sm">{new Date(pledge.createdAt).toLocaleDateString()}</p>
          </div>
          
          {pledge.verificationDate && (
            <div>
              <label className="text-sm font-medium text-gray-600">
                {pledge.status === DonorStatus.VERIFIED ? 'Approved Date' : 'Decision Date'}
              </label>
              <p className="text-sm">{new Date(pledge.verificationDate).toLocaleDateString()}</p>
            </div>
          )}
        </div>

        {pledge.verifiedBy && (
          <div>
            <label className="text-sm font-medium text-gray-600">
              {pledge.status === DonorStatus.VERIFIED ? 'Approved By' : 'Reviewed By'}
            </label>
            <p className="text-sm font-mono">{pledge.verifiedBy.slice(0, 10)}...{pledge.verifiedBy.slice(-8)}</p>
          </div>
        )}

        {/* Status Messages */}
        {pledge.status === DonorStatus.PENDING && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded">
            <div className="flex items-start">
              <span className="text-2xl mr-3">⏳</span>
              <div>
                <p className="text-yellow-800 font-medium">Pending Admin Verification</p>
                <p className="text-yellow-700 text-sm mt-1">
                  Your pledge is awaiting review by an administrator. You will be notified once it's approved or if more information is needed.
                </p>
              </div>
            </div>
          </div>
        )}
        
        {pledge.status === DonorStatus.VERIFIED && (
          <div className="bg-green-50 border-l-4 border-green-400 p-4 rounded">
            <div className="flex items-start">
              <span className="text-2xl mr-3">✅</span>
              <div>
                <p className="text-green-800 font-medium">Pledge Approved!</p>
                <p className="text-green-700 text-sm mt-1">
                  Your pledge has been verified and is now active in the system. Thank you for your commitment to saving lives!
                </p>
              </div>
            </div>
          </div>
        )}
        
        {pledge.status === DonorStatus.REVOKED && (
          <div className="bg-red-50 border-l-4 border-red-400 p-4 rounded">
            <div className="flex items-start">
              <span className="text-2xl mr-3">❌</span>
              <div>
                <p className="text-red-800 font-medium">Pledge Rejected</p>
                <p className="text-red-700 text-sm mt-1">
                  Unfortunately, your pledge was not approved by the administrator.
                </p>
                {(pledge as any).rejectionReason && (
                  <div className="mt-3 p-3 bg-white rounded border border-red-200">
                    <p className="text-xs font-medium text-gray-600 mb-1">Rejection Reason:</p>
                    <p className="text-sm text-gray-800">{(pledge as any).rejectionReason}</p>
                  </div>
                )}
                <p className="text-red-600 text-sm mt-2">
                  💡 You can submit a new pledge with corrected information.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Revoke Button */}
        {pledge.status !== DonorStatus.REVOKED && pledge.isActive && (
          <div className="pt-4 border-t mt-4">
            <div className="flex justify-between items-center">
              <p className="text-sm text-gray-600">
                Status: <span className="font-medium">{pledge.isActive ? 'Active' : 'Inactive'}</span>
              </p>
              <Button 
                variant="destructive"
                onClick={handleRevoke}
                disabled={isRevoking}
                className="bg-red-600 hover:bg-red-700"
              >
                {isRevoking ? 'Revoking...' : 'Revoke Pledge'}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}