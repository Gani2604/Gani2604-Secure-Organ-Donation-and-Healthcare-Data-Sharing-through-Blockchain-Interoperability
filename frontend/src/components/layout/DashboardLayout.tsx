import { ReactNode, useState } from 'react'
import { UserRole } from '@/types'
import { useNavigate, useLocation } from 'react-router-dom'
import { useWallet } from '@/hooks/useWallet'
import { useAuthStore } from '@/store/authStore'
import { 
  Bell, User, LogOut, X, CheckCircle, ChevronLeft, ChevronRight,
  Home, FileText, Users, Activity, Settings, Shield, 
  Heart, Calendar, Search, Plus, Lock, FileCode, ScrollText, Cog,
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
          { icon: Activity, label: 'Organ Matching', path: '/dashboard/doctor?tab=organ-matching', action: () => navigate('/dashboard/doctor?tab=organ-matching') },
          { icon: FileText, label: 'View EHR', path: '/dashboard/doctor?tab=ehr-viewer', action: () => navigate('/dashboard/doctor?tab=ehr-viewer') },
          { icon: Calendar, label: 'Allocation History', path: '/dashboard/doctor?tab=allocation-history', action: () => navigate('/dashboard/doctor?tab=allocation-history') },
          { icon: Plus, label: 'Patient Notes', path: '/dashboard/doctor?tab=patient-notes', action: () => navigate('/dashboard/doctor?tab=patient-notes') },
          { icon: Shield, label: 'FHIR Viewer', path: '/dashboard/doctor?tab=fhir-viewer', action: () => navigate('/dashboard/doctor?tab=fhir-viewer') },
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

  // Mock notifications (in real app, would come from blockchain events)
  const notifications = [
    {
      id: 1,
      title: 'Transaction Confirmed',
      message: 'Your latest transaction has been confirmed on Ganache',
      time: '2 minutes ago',
      type: 'success'
    },
    {
      id: 2,
      title: 'New Role Assignment',
      message: `You are connected as ${userRole}`,
      time: '5 minutes ago', 
      type: 'info'
    }
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-green-500 rounded-lg"></div>
              <span className="text-xl font-bold">MedLink</span>
              <span className="px-2 py-1 bg-gray-100 text-gray-600 text-sm rounded">
                {userRole}
              </span>
            </div>
            <div className="flex items-center space-x-4 relative">
              {/* Notifications Button */}
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative text-gray-500 hover:text-gray-700 p-2 rounded-md hover:bg-gray-100"
              >
                <Bell size={20} />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                    {notifications.length}
                  </span>
                )}
              </button>

              {/* Profile Button */}
              <button 
                onClick={() => setShowProfile(!showProfile)}
                className="text-gray-500 hover:text-gray-700 p-2 rounded-md hover:bg-gray-100"
              >
                <User size={20} />
              </button>

              {/* Disconnect Button */}
              <button 
                onClick={handleDisconnect}
                className="text-red-500 hover:text-red-700 p-2 rounded-md hover:bg-red-50 flex items-center space-x-1"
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
                    {notifications.map((notification) => (
                      <div key={notification.id} className="p-4 border-b border-gray-100 last:border-b-0">
                        <div className="flex items-start space-x-3">
                          <CheckCircle size={16} className="text-green-500 mt-1" />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-gray-900">{notification.title}</p>
                            <p className="text-sm text-gray-600">{notification.message}</p>
                            <p className="text-xs text-gray-400 mt-1">{notification.time}</p>
                          </div>
                        </div>
                      </div>
                    ))}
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
                        <p className="text-sm text-green-600">Ganache (Local)</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-700">Status</label>
                        <p className="text-sm text-green-600">✓ Connected & Verified</p>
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
        <nav className={`${sidebarCollapsed ? 'w-16' : 'w-64'} bg-white border-r border-gray-200 min-h-screen transition-all duration-300 relative`}>
          {/* Collapse Toggle Button */}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="absolute -right-3 top-6 bg-white border border-gray-200 rounded-full p-1.5 hover:bg-gray-50 z-10"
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
                      className={`w-full flex items-center px-3 py-2 rounded-lg text-left transition-colors ${
                        isActive
                          ? 'bg-blue-100 text-blue-700 border border-blue-200'
                          : 'text-gray-700 hover:bg-gray-100'
                      }`}
                      title={sidebarCollapsed ? item.label : ''}
                    >
                      <Icon className={`${sidebarCollapsed ? 'w-5 h-5' : 'w-4 h-4 mr-3'} flex-shrink-0`} />
                      {!sidebarCollapsed && (
                        <span className="truncate">{item.label}</span>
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