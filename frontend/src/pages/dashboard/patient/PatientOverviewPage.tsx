import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useWalletStore } from '@/store/walletStore'
import { Card, CardContent } from '@/components/ui/card'
import { Loader2 } from 'lucide-react'
import { DashboardStats } from '@/components/patient/DashboardStats'
import { apiService } from '@/services/api'

export function PatientOverviewPage() {
  const navigate = useNavigate()
  const { address } = useWalletStore()
  const [stats, setStats] = useState({
    totalPledges: 0,
    activeRequests: 0,
    ehrRecords: 0,
    doctorsWithAccess: 0
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadDashboardStats()
  }, [address])

  const loadDashboardStats = async () => {
    if (!address) return

    try {
      setLoading(true)
      
      // Fetch stats from various endpoints
      const [pledgeRes, requestsRes, ehrRes, consentsRes] = await Promise.all([
        apiService.getDonorPledge(address).catch(() => ({ success: false, data: null })),
        apiService.getMyOrganRequests(address).catch(() => ({ success: false, data: [] })),
        apiService.getMedicalRecords(address).catch(() => ({ success: false, data: [] })),
        apiService.getMedicalRecordConsents(address).catch(() => ({ success: false, data: [] }))
      ])

      setStats({
        totalPledges: pledgeRes.success && pledgeRes.data ? 1 : 0,
        activeRequests: requestsRes.success ? (requestsRes.data?.filter((r: any) => r.status === 'pending' || r.status === 'matched').length || 0) : 0,
        ehrRecords: ehrRes.success ? (ehrRes.data?.length || 0) : 0,
        doctorsWithAccess: consentsRes.success ? (consentsRes.data?.filter((c: any) => c.isGranted).length || 0) : 0
      })

      console.log('📊 Dashboard stats loaded:', stats)
    } catch (error) {
      console.error('❌ Error loading stats:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="text-center">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-blue-500" />
            <p className="text-gray-600">Loading your dashboard...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Dashboard Overview</h1>
        <p className="text-gray-600">
          Welcome back! Here's a summary of your medical records and activities.
        </p>
      </div>

      <DashboardStats stats={stats} />

      {/* Recent Activity Section */}
      <Card>
        <CardContent className="p-6">
          <h2 className="text-xl font-semibold mb-4">📋 Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <button
              onClick={() => navigate('/dashboard/patient/organ-request')}
              className="p-4 border rounded-lg hover:bg-gray-50 transition-colors text-left cursor-pointer"
            >
              <div className="text-2xl mb-2">🏥</div>
              <div className="font-medium">Request an Organ</div>
              <div className="text-sm text-gray-500">Submit a new transplant request</div>
            </button>
            
            <button
              onClick={() => navigate('/dashboard/patient/donor-pledge')}
              className="p-4 border rounded-lg hover:bg-gray-50 transition-colors text-left cursor-pointer"
            >
              <div className="text-2xl mb-2">❤️</div>
              <div className="font-medium">Become a Donor</div>
              <div className="text-sm text-gray-500">Register as an organ donor</div>
            </button>
            
            <button
              onClick={() => navigate('/dashboard/patient/ehr')}
              className="p-4 border rounded-lg hover:bg-gray-50 transition-colors text-left cursor-pointer"
            >
              <div className="text-2xl mb-2">📄</div>
              <div className="font-medium">Upload EHR</div>
              <div className="text-sm text-gray-500">Add medical records securely</div>
            </button>

            <button
              onClick={() => navigate('/dashboard/patient/zkp-eligibility')}
              className="p-4 border rounded-lg hover:bg-gray-50 transition-colors text-left cursor-pointer"
            >
              <div className="text-2xl mb-2">🔐</div>
              <div className="font-medium">Verify Eligibility</div>
              <div className="text-sm text-gray-500">Generate ZK proof privately</div>
            </button>
          </div>
        </CardContent>
      </Card>

      {/* System Status */}
      <Card>
        <CardContent className="p-6">
          <h2 className="text-xl font-semibold mb-4">⚡ System Status</h2>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span>Blockchain Network</span>
              <span className="text-green-600 font-medium">✓ Connected</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Wallet Address</span>
              <span className="font-mono text-xs">{address?.slice(0, 16)}...{address?.slice(-8)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Account Status</span>
              <span className="text-blue-600 font-medium">Active</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
