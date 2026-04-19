import { ReactNode, useEffect, useState } from 'react'
import { UserRole } from '@/types'
import { useNavigate, useLocation } from 'react-router-dom'
import { useWallet } from '@/hooks/useWallet'
import { useAuthStore } from '@/store/authStore'
import { apiService } from '@/services/api'
import { 
  Bell, User, LogOut, X, CheckCircle, ChevronLeft, ChevronRight,
  Home, FileText, Users, Activity, Settings, Shield, 
  Heart, Calendar, Search, Lock, FileCode, ScrollText, Cog,
  Building2, BarChart3, AlertTriangle
} from 'lucide-react'

interface DashboardLayoutProps {
  children: ReactNode
  userRole: UserRole
}

export function DashboardLayout({ children, userRole }: DashboardLayoutProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { address, disconnect } = useWallet()
  const { logout } = useAuthStore()
  const [showNotifications, setShowNotifications] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const [notifications, setNotifications] = useState<any[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notificationsLoading, setNotificationsLoading] = useState(false)

  // Navigation items based on user role
  const getNavigationItems = () => {
    const commonItems = [
      { icon: Home, label: 'Dashboard', path: '/dashboard', action: () => navigate('/dashboard') }
    ]

    switch (userRole) {
      case UserRole.PATIENT:
        return [
          ...commonItems,
          { icon: Heart, label: 'Donor Pledge', path: '/dashboard/patient/donor-pledge', action: () => navigate('/dashboard/patient/donor-pledge') },
          { icon: CheckCircle, label: 'My Pledge Status', path: '/dashboard/patient/pledge-status', action: () => navigate('/dashboard/patient/pledge-status') },
          { icon: Search, label: 'Organ Request', path: '/dashboard/patient/organ-request', action: () => navigate('/dashboard/patient/organ-request') },
          { icon: FileText, label: 'My Requests', path: '/dashboard/patient/my-requests', action: () => navigate('/dashboard/patient/my-requests') },
          { icon: Activity, label: 'Medical Records (EHR)', path: '/dashboard/patient/ehr', action: () => navigate('/dashboard/patient/ehr') },
          { icon: Lock, label: 'Consent Management', path: '/dashboard/patient/consent', action: () => navigate('/dashboard/patient/consent') },
          { icon: Shield, label: 'ZK Proof Eligibility', path: '/dashboard/patient/zkp-eligibility', action: () => navigate('/dashboard/patient/zkp-eligibility') },
          { icon: Bell, label: 'Notifications', path: '/dashboard/patient/notifications', action: () => navigate('/dashboard/patient/notifications') },
          { icon: Settings, label: 'Profile Settings', path: '/dashboard/patient/settings', action: () => navigate('/dashboard/patient/settings') }
        ]
      
      case UserRole.DOCTOR:
        return [
          ...commonItems,
          { icon: Search, label: 'Search Patients', path: '/dashboard/doctor?tab=search', action: () => navigate('/dashboard/doctor?tab=search') },
          { icon: FileText, label: 'Upload EHR', path: '/dashboard/doctor?tab=ehr-upload', action: () => navigate('/dashboard/doctor?tab=ehr-upload') },
          { icon: Shield, label: 'Verify ZK Proofs', path: '/dashboard/doctor?tab=zkp-verify', action: () => navigate('/dashboard/doctor?tab=zkp-verify') },
          { icon: Heart, label: 'View Donors', path: '/dashboard/doctor?tab=donors', action: () => navigate('/dashboard/doctor?tab=donors') },
          { icon: FileText, label: 'View EHR', path: '/dashboard/doctor?tab=ehr-viewer', action: () => navigate('/dashboard/doctor?tab=ehr-viewer') },
          { icon: Calendar, label: 'Allocation History', path: '/dashboard/doctor?tab=allocation-history', action: () => navigate('/dashboard/doctor?tab=allocation-history') },
          { icon: Bell, label: 'Notifications', path: '/dashboard/doctor?tab=notifications', action: () => navigate('/dashboard/doctor?tab=notifications') },
          { icon: Settings, label: 'Settings', path: '/dashboard/doctor?tab=settings', action: () => navigate('/dashboard/doctor?tab=settings') }
        ]
      
      case UserRole.ADMIN:
        return [
          ...commonItems,
          { icon: Shield, label: 'Donor Verification', path: '/dashboard/admin/verification', action: () => navigate('/dashboard/admin/verification') },
          { icon: Heart, label: 'Organ Allocation', path: '/dashboard/admin/allocation', action: () => navigate('/dashboard/admin/allocation') },
          { icon: Users, label: 'User Management', path: '/dashboard/admin/users', action: () => navigate('/dashboard/admin/users') },
          { icon: Activity, label: 'Blockchain Events', path: '/dashboard/admin/events', action: () => navigate('/dashboard/admin/events') },
          { icon: FileText, label: 'System Statistics', path: '/dashboard/admin/statistics', action: () => navigate('/dashboard/admin/statistics') },
          { icon: FileCode, label: 'Contract Management', path: '/dashboard/admin/contracts', action: () => navigate('/dashboard/admin/contracts') },
          { icon: Bell, label: 'Notifications', path: '/dashboard/admin/notifications', action: () => navigate('/dashboard/admin/notifications') },
          { icon: ScrollText, label: 'Audit Logs', path: '/dashboard/admin/audit-logs', action: () => navigate('/dashboard/admin/audit-logs') },
          { icon: Cog, label: 'Configuration', path: '/dashboard/admin/config', action: () => navigate('/dashboard/admin/config') },
          { icon: Building2, label: 'Hospital Interoperability', path: '/dashboard/admin/hospitals', action: () => navigate('/dashboard/admin/hospitals') },
          { icon: BarChart3, label: 'Reports & Analytics', path: '/dashboard/admin/reports', action: () => navigate('/dashboard/admin/reports') },
          { icon: AlertTriangle, label: 'Emergency Actions', path: '/dashboard/admin/emergency', action: () => navigate('/dashboard/admin/emergency') },
          { icon: Settings, label: 'System Settings', path: '/dashboard/admin/settings', action: () => navigate('/dashboard/admin/settings') }
        ]
      
      default:
        return commonItems
    }
  }

  const navigationItems = getNavigationItems()

  // Handle disconnect functionality
  const handleDisconnect = async () => {
    try {
      await disconnect()
      logout()
      navigate('/')
    } catch (error) {
      console.error('Error disconnecting:', error)
    }
  }

  const formatTime = (iso?: string) => {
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

  // Poll unread count so the bell badge stays in sync
  useEffect(() => {
    if (!address) {
      setUnreadCount(0)
      setNotifications([])
      return
    }

    let cancelled = false
    let inFlight = false

    const refreshUnreadCount = async () => {
      if (inFlight) return
      try {
        inFlight = true
        const response = await apiService.getUnreadNotificationCount(address)
        const payload: any = (response as any)?.data ?? response
        const count = payload?.data?.count ?? payload?.count
        if (!cancelled && typeof count === 'number') setUnreadCount(count)
      } catch {
        // ignore (common during auth/bootstrap)
      } finally {
        inFlight = false
      }
    }

    refreshUnreadCount()
    const interval = setInterval(refreshUnreadCount, 30000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [address])

  // Fetch notifications when dropdown opens
  useEffect(() => {
    if (!showNotifications) return
    if (!address) return

    let cancelled = false

    const fetchNotifications = async () => {
      try {
        setNotificationsLoading(true)
        const response = await apiService.getNotifications(address, false)
        const payload: any = (response as any)?.data ?? response
        const list = payload?.data ?? []

        if (!cancelled && Array.isArray(list)) {
          setNotifications(list)
          setUnreadCount(list.filter((n: any) => !n?.read).length)
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setNotificationsLoading(false)
      }
    }

    fetchNotifications()
    return () => {
      cancelled = true
    }
  }, [showNotifications, address])

  const markAsRead = async (notificationId: string) => {
    try {
      await apiService.markNotificationAsRead(notificationId)
      setNotifications((prev) =>
        (prev || []).map((n: any) => (n?._id === notificationId ? { ...n, read: true } : n))
      )
      setUnreadCount((prev) => Math.max(0, prev - 1))
    } catch {
      // ignore
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <img src="/logo.svg" alt="MedLink" className="w-8 h-8" />
              <span className="text-xl font-bold text-[#1E3A8A]">MedLink</span>
              <span className="px-3 py-1 bg-[#E8F0FF] text-[#2563EB] text-sm rounded-lg font-medium">
                {userRole}
              </span>
            </div>
            <div className="flex items-center space-x-4 relative">
              {/* Notifications Button */}
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative text-[#334155] hover:text-[#2563EB] p-2 rounded-md hover:bg-[#E8F0FF] transition-colors duration-200"
              >
                <Bell size={20} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Profile Button */}
              <button 
                onClick={() => setShowProfile(!showProfile)}
                className="text-[#334155] hover:text-[#2563EB] p-2 rounded-md hover:bg-[#E8F0FF] transition-colors duration-200"
              >
                <User size={20} />
              </button>

              {/* Disconnect Button */}
              <button 
                onClick={handleDisconnect}
                className="text-red-500 hover:text-red-600 p-2 rounded-md hover:bg-red-50 flex items-center space-x-1 transition-colors duration-200"
              >
                <LogOut size={20} />
                <span>Disconnect</span>
              </button>

              {/* Notifications Dropdown */}
              {showNotifications && (
                <div className="absolute right-0 top-12 w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
                  <div className="p-4 border-b border-gray-200 flex justify-between items-center">
                    <h3 className="font-semibold">Notifications</h3>
                    <button onClick={() => setShowNotifications(false)}>
                      <X size={16} />
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {notificationsLoading ? (
                      <div className="p-4 text-sm text-gray-600">Loading...</div>
                    ) : notifications.length === 0 ? (
                      <div className="p-4 text-sm text-gray-600">No notifications yet.</div>
                    ) : (
                      notifications.slice(0, 20).map((notification: any) => (
                        <button
                          key={notification._id}
                          type="button"
                          onClick={() => {
                            if (notification?._id && !notification?.read) {
                              markAsRead(String(notification._id))
                            }
                            const actionUrl = notification?.actionUrl
                            if (actionUrl) navigate(actionUrl)
                          }}
                          className={`w-full text-left p-4 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors ${
                            notification?.read ? '' : 'bg-blue-50'
                          }`}
                        >
                          <div className="flex items-start space-x-3">
                            <CheckCircle size={16} className="text-green-500 mt-1" />
                            <div className="flex-1">
                              <p className="text-sm font-medium text-gray-900">
                                {notification?.title || 'Notification'}
                                {!notification?.read && (
                                  <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-800">
                                    New
                                  </span>
                                )}
                              </p>
                              <p className="text-sm text-gray-600">{notification?.message || ''}</p>
                              <p className="text-xs text-gray-400 mt-1">{formatTime(notification?.createdAt)}</p>
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Profile Dropdown */}
              {showProfile && (
                <div className="absolute right-0 top-12 w-72 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
                  <div className="p-4 border-b border-gray-200 flex justify-between items-center">
                    <h3 className="font-semibold">Profile</h3>
                    <button onClick={() => setShowProfile(false)}>
                      <X size={16} />
                    </button>
                  </div>
                  <div className="p-4">
                    <div className="space-y-3">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Role</label>
                        <p className="text-sm text-gray-900">{userRole}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-700">Wallet Address</label>
                        <p className="text-sm text-gray-900 font-mono">
                          {address ? `${address.slice(0, 6)}...${address.slice(-4)}` : 'Not connected'}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-700">Network</label>
                        <p className="text-sm text-[#0B1E3D] font-semibold">Ganache (Local)</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-700">Status</label>
                        <p className="text-sm text-[#0B1E3D] font-semibold">✓ Connected & Verified</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Collapsible Sidebar */}
      <div className="flex">
        <nav className={`${sidebarCollapsed ? 'w-16' : 'w-64'} bg-[#F8FAFC] border-r border-gray-200 min-h-screen transition-all duration-300 relative shadow-sm`}>
          
          {/* Collapse Toggle Button */}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="absolute -right-3 top-6 bg-white border-2 border-gray-200 rounded-full p-1.5 hover:bg-[#E8F0FF] hover:border-[#2563EB] text-[#334155] hover:text-[#2563EB] z-10 transition-all duration-200 shadow-md"
          >
            {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>

          {/* Navigation Items */}
          <div className="p-4 pt-6">
            <ul className="space-y-2">
              {navigationItems.map((item, index) => {
                const Icon = item.icon
                const isActive = location.pathname === item.path
                
                return (
                  <li key={index}>
                    <button
                      onClick={item.action}
                      className={`w-full flex items-center px-3 py-2.5 rounded-lg text-left transition-all duration-200 ${
                        isActive
                          ? 'bg-[#2563EB] text-white shadow-md'
                          : 'text-[#334155] hover:bg-[#E8F0FF] hover:text-[#2563EB]'
                      }`}
                      title={sidebarCollapsed ? item.label : ''}
                    >
                      <Icon className={`${sidebarCollapsed ? 'w-5 h-5' : 'w-4 h-4 mr-3'} flex-shrink-0`} />
                      {!sidebarCollapsed && (
                        <span className="truncate font-medium">{item.label}</span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </nav>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  )
}