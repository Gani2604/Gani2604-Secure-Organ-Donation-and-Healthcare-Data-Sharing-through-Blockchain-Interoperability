import { useEffect, useState } from 'react'
import { useAuthStore } from '@/store/authStore'
import { useWalletStore } from '@/store/walletStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Heart, FileText, Activity, Users, TrendingUp, Clock, Search } from 'lucide-react'

interface DashboardStats {
  totalDonorPledges: number
  activeOrganRequests: number
  ehrRecords: number
  doctorsWithAccess: number
}

export function PatientDashboard() {
  const { user } = useAuthStore()
  const { address } = useWalletStore()
  const [stats, setStats] = useState<DashboardStats>({
    totalDonorPledges: 0,
    activeOrganRequests: 0,
    ehrRecords: 0,
    doctorsWithAccess: 0
  })
  const [loading, setLoading] = useState(true)

  // Truncate wallet address for display
  const truncateAddress = (addr: string) => {
    if (!addr) return ''
    return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`
  }

  useEffect(() => {
    // Fetch dashboard stats from API
    const fetchStats = async () => {
      try {
        setLoading(true)
        // TODO: Replace with actual API call
        // const response = await fetch(`/api/patient/stats/${address}`)
        // const data = await response.json()
        
        // Mock data for now
        setTimeout(() => {
          setStats({
            totalDonorPledges: 1,
            activeOrganRequests: 2,
            ehrRecords: 5,
            doctorsWithAccess: 3
          })
          setLoading(false)
        }, 500)
      } catch (error) {
        console.error('Error fetching stats:', error)
        setLoading(false)
      }
    }

    if (address) {
      fetchStats()
    }
  }, [address])

  const statsCards = [
    {
      title: 'Total Donor Pledges',
      value: stats.totalDonorPledges,
      icon: Heart,
      color: 'from-red-500 to-pink-500',
      bgColor: 'bg-red-50',
      textColor: 'text-red-600'
    },
    {
      title: 'Active Organ Requests',
      value: stats.activeOrganRequests,
      icon: TrendingUp,
      color: 'from-blue-500 to-cyan-500',
      bgColor: 'bg-blue-50',
      textColor: 'text-blue-600'
    },
    {
      title: 'EHR Records Uploaded',
      value: stats.ehrRecords,
      icon: FileText,
      color: 'from-green-500 to-emerald-500',
      bgColor: 'bg-green-50',
      textColor: 'text-green-600'
    },
    {
      title: 'Doctors with Access',
      value: stats.doctorsWithAccess,
      icon: Users,
      color: 'from-purple-500 to-indigo-500',
      bgColor: 'bg-purple-50',
      textColor: 'text-purple-600'
    }
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <Card className="bg-gradient-to-r from-blue-500 to-purple-600 text-white">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold mb-2">
                Welcome back, {user?.id || 'Patient'}! 👋
              </h1>
              <p className="text-blue-100 mb-4">
                Manage your organ donation pledges, requests, and medical records
              </p>
              <div className="flex items-center space-x-4 text-sm">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                  <span>Wallet Connected</span>
                </div>
                <div className="bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full">
                  {truncateAddress(address || '')}
                </div>
                <div className="flex items-center space-x-1">
                  <Clock className="w-4 h-4" />
                  <span>{new Date().toLocaleDateString()}</span>
                </div>
              </div>
            </div>
            <div className="hidden md:block">
              <Activity className="w-32 h-32 opacity-20" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statsCards.map((stat, index) => {
          const Icon = stat.icon
          return (
            <Card key={index} className="hover:shadow-lg transition-shadow duration-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-gray-600">
                  {stat.title}
                </CardTitle>
                <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                  <Icon className={`w-5 h-5 ${stat.textColor}`} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline space-x-2">
                  <div className="text-3xl font-bold">{stat.value}</div>
                  {stat.value > 0 && (
                    <span className="text-xs text-green-600 flex items-center">
                      <TrendingUp className="w-3 h-3 mr-1" />
                      Active
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {stat.value === 0 ? 'No records yet' : 'View details →'}
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Activity className="w-5 h-5" />
            <span>Recent Activity</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {stats.activeOrganRequests === 0 && stats.totalDonorPledges === 0 && stats.ehrRecords === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Activity className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No recent activity</p>
                <p className="text-sm mt-1">Start by registering as a donor or creating an organ request</p>
              </div>
            ) : (
              <div className="text-gray-600">
                <p>✅ Dashboard loaded successfully</p>
                <p className="text-sm text-gray-500 mt-2">Activity timeline coming soon...</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              onClick={() => window.location.href = '/dashboard/patient/donor-pledge'}
              className="p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-red-500 hover:bg-red-50 transition-all duration-200 text-left"
            >
              <Heart className="w-8 h-8 text-red-500 mb-2" />
              <h3 className="font-semibold mb-1">Register as Donor</h3>
              <p className="text-sm text-gray-600">Save lives by pledging your organs</p>
            </button>
            
            <button
              onClick={() => window.location.href = '/dashboard/patient/organ-request'}
              className="p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all duration-200 text-left"
            >
              <Search className="w-8 h-8 text-blue-500 mb-2" />
              <h3 className="font-semibold mb-1">Create Organ Request</h3>
              <p className="text-sm text-gray-600">Find a matching organ donor</p>
            </button>
            
            <button
              onClick={() => window.location.href = '/dashboard/patient/ehr'}
              className="p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition-all duration-200 text-left"
            >
              <FileText className="w-8 h-8 text-green-500 mb-2" />
              <h3 className="font-semibold mb-1">Upload Medical Record</h3>
              <p className="text-sm text-gray-600">Add your EHR to the blockchain</p>
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
