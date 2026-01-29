import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useWallet } from '@/hooks/useWallet'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { LogOut } from 'lucide-react'

// Import Admin Components
import { 
  DonorVerificationQueue, 
  AllDonorsList,
  OrganAllocationPanel, 
  UserManagement, 
  BlockchainEventLog, 
  SystemStats, 
  ContractInteraction 
} from '@/components/admin/AdminComponents'

type TabType = 'overview' | 'verification' | 'allDonors' | 'allocation' | 'users' | 'events' | 'stats' | 'contracts'

export function AdminDashboard() {
  const { address, chainId, disconnect } = useWallet()
  const { logout } = useAuthStore()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<TabType>('overview')

  const handleLogout = async () => {
    try {
      await disconnect()
      logout()
      navigate('/')
    } catch (error) {
      console.error('Error logging out:', error)
    }
  }

  const tabs = [
    { id: 'overview' as TabType, label: '📊 Overview', icon: '📊' },
    { id: 'verification' as TabType, label: '⏳ Pending Donors', icon: '⏳' },
    { id: 'allDonors' as TabType, label: '👥 View All Donors', icon: '👥' },
    { id: 'allocation' as TabType, label: '🏥 Allocation', icon: '🏥' },
    { id: 'users' as TabType, label: '� Users', icon: '�' },
    { id: 'events' as TabType, label: '🔔 Events', icon: '🔔' },
    { id: 'stats' as TabType, label: '📊 Statistics', icon: '📊' },
    { id: 'contracts' as TabType, label: '⚙️ Contracts', icon: '⚙️' }
  ]

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="space-y-6">
            <SystemStats />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <DonorVerificationQueue />
              <BlockchainEventLog />
            </div>
          </div>
        )
      
      case 'verification':
        return <DonorVerificationQueue />
      
      case 'allDonors':
        return <AllDonorsList />
      
      case 'allocation':
        return <OrganAllocationPanel />
      
      case 'users':
        return <UserManagement />
      
      case 'events':
        return <BlockchainEventLog />
      
      case 'stats':
        return <SystemStats />
      
      case 'contracts':
        return <ContractInteraction />
      
      default:
        return <div>Tab not found</div>
    }
  }

  return (
    <div className="p-6 bg-gradient-to-br from-purple-50 to-pink-100 min-h-screen">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-900 mb-2">Admin Dashboard</h1>
            <p className="text-gray-600">Comprehensive system administration and blockchain management</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm text-gray-700 bg-white px-4 py-2 rounded-full shadow-md border">
              <span className="font-semibold">Connected:</span> {address?.slice(0, 6)}...{address?.slice(-4)} | 
              <span className="font-semibold ml-2">Chain:</span> {chainId}
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleLogout}
              className="flex items-center gap-2"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
        
        {/* Tab Navigation */}
        <div className="bg-white rounded-lg shadow-lg mb-6 overflow-hidden">
          <div className="flex overflow-x-auto">
            {tabs.map(tab => (
              <Button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                variant={activeTab === tab.id ? 'default' : 'ghost'}
                className={`flex-shrink-0 px-4 py-3 text-sm font-medium rounded-none border-b-2 transition-colors ${
                  activeTab === tab.id 
                    ? 'border-purple-500 bg-purple-50 text-purple-600' 
                    : 'border-transparent hover:border-gray-300'
                }`}
              >
                <span className="mr-2">{tab.icon}</span>
                {tab.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="bg-white rounded-lg shadow-lg p-6">
          {renderTabContent()}
        </div>
      </div>
    </div>
  )
}