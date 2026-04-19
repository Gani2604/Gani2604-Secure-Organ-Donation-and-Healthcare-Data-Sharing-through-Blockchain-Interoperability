import { useEffect, useState } from 'react'
import { useAuthStore } from '@/store/authStore'
import { useWalletStore } from '@/store/walletStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Heart, FileText, Activity, Users, TrendingUp, Clock, Bell, Lock, Unlock, Eye } from 'lucide-react'
import { API_BASE_URL } from '@/utils/constants'
import { apiService } from '@/services/api'

interface DashboardStats {
  totalDonorPledges: number
  activeOrganRequests: number
  ehrRecords: number
  doctorsWithAccess: number
}

interface Notification {
  _id: string
  type: string
  title: string
  message: string
  read: boolean
  createdAt: string
  actionUrl?: string
  actionLabel?: string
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
  const [recentNotifications, setRecentNotifications] = useState<Notification[]>([])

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
        // TODO: Fetch real stats from API
        const response = await fetch(`${API_BASE_URL}/patient/stats/${address}`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        });
        
        if (response.ok) {
          const result = await response.json();
          setStats(result.data || {
            totalDonorPledges: 0,
            activeOrganRequests: 0,
            ehrRecords: 0,
            doctorsWithAccess: 0
          });
        } else {
          setStats({
            totalDonorPledges: 0,
            activeOrganRequests: 0,
            ehrRecords: 0,
            doctorsWithAccess: 0
          });
        }
        setLoading(false)
      } catch (error) {
        console.error('Error fetching stats:', error)
        setLoading(false)
      }
    }

    const fetchRecentActivity = async () => {
      try {
        const response = await apiService.getNotifications(address as string, false)
        const payload: any = (response as any)?.data ?? response
        const list = payload?.data
        if (Array.isArray(list)) {
          setRecentNotifications(list.slice(0, 5))
        } else {
          setRecentNotifications([])
        }
      } catch {
        setRecentNotifications([])
      }
    }

    if (address) {
      fetchStats()
      fetchRecentActivity()
    }
  }, [address])

  const formatDate = (iso?: string) => {
    if (!iso) return ''
    const date = new Date(iso)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const minutes = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days = Math.floor(diff / 86400000)
    if (minutes < 1) return 'just now'
    if (minutes < 60) return `${minutes}m ago`
    if (hours < 24) return `${hours}h ago`
    if (days < 7) return `${days}d ago`
    return date.toLocaleDateString()
  }

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'ORGAN_MATCH':
      case 'DONOR_PLEDGE':
        return <Heart className="w-4 h-4 text-red-500" />
      case 'REQUEST_STATUS':
        return <FileText className="w-4 h-4 text-blue-500" />
      case 'CONSENT_GRANTED':
        return <Unlock className="w-4 h-4 text-green-600" />
      case 'CONSENT_REVOKED':
        return <Lock className="w-4 h-4 text-gray-600" />
      case 'EHR_ACCESS':
        return <Eye className="w-4 h-4 text-purple-600" />
      default:
        return <Bell className="w-4 h-4 text-gray-500" />
    }
  }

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
      <Card className="bg-[#F8FAFC] border-[#E8F0FF] shadow-sm">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold mb-2 text-[#1E3A8A]">
                Welcome back, {user?.id || 'Patient'}! 👋
              </h1>
              <p className="text-[#475569] mb-4 text-base">
                Manage your organ donation pledges, requests, and medical records
              </p>
              <div className="flex items-center space-x-4 text-sm">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-[#475569] font-medium">Wallet Connected</span>
                </div>
                <div className="bg-white border border-[#E8F0FF] px-3 py-1 rounded-full text-[#334155]">
                  {truncateAddress(address || '')}
                </div>
                <div className="flex items-center space-x-1 text-[#475569]">
                  <Clock className="w-4 h-4" />
                  <span>{new Date().toLocaleDateString()}</span>
                </div>
              </div>
            </div>
            <div className="hidden md:block">
              <Activity className="w-32 h-32 text-[#2563EB] opacity-10" />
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
            {recentNotifications.length === 0 && stats.activeOrganRequests === 0 && stats.totalDonorPledges === 0 && stats.ehrRecords === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Activity className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No recent activity</p>
                <p className="text-sm mt-1">Start by registering as a donor or creating an organ request</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentNotifications.length > 0 ? (
                  recentNotifications.map((n) => (
                    <div key={n._id} className="flex items-start gap-3 p-3 rounded-lg border border-gray-100 bg-white">
                      <div className="mt-0.5">{getActivityIcon(n.type)}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-semibold text-gray-900 truncate">
                            {n.title}
                            {!n.read && (
                              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-800">
                                New
                              </span>
                            )}
                          </p>
                          <span className="text-xs text-gray-500 whitespace-nowrap">{formatDate(n.createdAt)}</span>
                        </div>
                        <p className="text-sm text-gray-600 mt-1 line-clamp-2">{n.message}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-gray-600">
                    <p>Stats updated successfully.</p>
                    <p className="text-sm text-gray-500 mt-2">No notifications yet.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Health Tips & Resources */}
      <Card className="bg-gradient-to-br from-blue-50 to-indigo-50">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Heart className="w-5 h-5 text-blue-600" />
            <span>Health Tips & Resources</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="bg-white rounded-lg p-4 shadow-sm">
              <h4 className="font-semibold text-gray-900 mb-2">🩺 Organ Donation Facts</h4>
              <p className="text-sm text-gray-600">One organ donor can save up to 8 lives. Register today to make a difference.</p>
            </div>
            <div className="bg-white rounded-lg p-4 shadow-sm">
              <h4 className="font-semibold text-gray-900 mb-2">💚 Living a Healthy Life</h4>
              <p className="text-sm text-gray-600">Regular health check-ups and maintaining medical records help in faster organ allocation during emergencies.</p>
            </div>
            <div className="bg-white rounded-lg p-4 shadow-sm">
              <h4 className="font-semibold text-gray-900 mb-2">🔒 Your Privacy Matters</h4>
              <p className="text-sm text-gray-600">All your medical data is secured using blockchain technology and zero-knowledge proofs.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
