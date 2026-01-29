import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useWallet } from '@/hooks/useWallet'
import { DonorStatus, Donor } from '@/types'

interface MyPledgeStatusProps {
  pledge: Donor | null
  onRevoke: () => void
}

export function MyPledgeStatus({ pledge, onRevoke }: MyPledgeStatusProps) {
  const { address } = useWallet()
  const [isRevoking, setIsRevoking] = useState(false)

  const getStatusBadge = (status: DonorStatus) => {
    const variants = {
      [DonorStatus.PENDING]: { variant: 'warning' as const, text: 'Pending Verification' },
      [DonorStatus.VERIFIED]: { variant: 'info' as const, text: 'Verified' },
      [DonorStatus.ACTIVE]: { variant: 'success' as const, text: 'Active' },
      [DonorStatus.INACTIVE]: { variant: 'default' as const, text: 'Inactive' },
      [DonorStatus.REVOKED]: { variant: 'error' as const, text: 'Revoked' }
    }
    
    const config = variants[status]
    return <Badge variant={config.variant}>{config.text}</Badge>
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
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl text-blue-600 flex items-center justify-between">
          📋 My Pledge Status
          {getStatusBadge(pledge.status)}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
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
              // Defensive: ensure bloodType is always a string
              if (!pledge?.bloodType) return 'Unknown';
              const bloodType = String(pledge.bloodType);
              // If it's already formatted like "O+" or "A-", return as-is
              // Otherwise replace underscore: "O_POS" -> "O POS"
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
                // Defensive: handle both string and non-string organ values
                const organStr = typeof organ === 'string' ? organ : String(organ);
                return (
                  <Badge key={`${organStr}-${index}`} variant="info">
                    {organStr.replace(/_/g, ' ')}
                  </Badge>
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
              <label className="text-sm font-medium text-gray-600">Verification Date</label>
              <p className="text-sm">{new Date(pledge.verificationDate).toLocaleDateString()}</p>
            </div>
          )}
        </div>

        {pledge.verifiedBy && (
          <div>
            <label className="text-sm font-medium text-gray-600">Verified By</label>
            <p className="text-sm font-mono">{pledge.verifiedBy.slice(0, 10)}...{pledge.verifiedBy.slice(-8)}</p>
          </div>
        )}

        <div className="pt-4 border-t">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-sm text-gray-600">
                Status: <span className="font-medium">{pledge.isActive ? 'Active' : 'Inactive'}</span>
              </p>
            </div>
            
            {pledge.status !== DonorStatus.REVOKED && pledge.isActive && (
              <Button 
                variant="destructive"
                onClick={handleRevoke}
                disabled={isRevoking}
                className="bg-red-600 hover:bg-red-700"
              >
                {isRevoking ? 'Revoking...' : 'Revoke Pledge'}
              </Button>
            )}
          </div>
        </div>

        {pledge.status === DonorStatus.PENDING && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
            <p className="text-yellow-800 text-sm">
              ⏳ Your pledge is pending verification by an administrator. 
              You will be notified once it's approved.
            </p>
          </div>
        )}
        
        {pledge.status === DonorStatus.VERIFIED && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-3">
            <p className="text-green-800 text-sm">
              ✅ Your pledge has been verified and is now active in the system.
            </p>
          </div>
        )}
        
        {pledge.status === DonorStatus.REVOKED && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800 text-sm font-semibold mb-2">
              ❌ Your pledge has been rejected by an administrator.
            </p>
            {pledge.verificationNotes && (
              <div className="mt-2 p-3 bg-white rounded border border-red-200">
                <p className="text-xs text-gray-600 mb-1">Reason:</p>
                <p className="text-sm text-gray-800">{pledge.verificationNotes}</p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}