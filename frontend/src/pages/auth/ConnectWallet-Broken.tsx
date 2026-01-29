import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Wallet, Users, Crown, Stethoscope } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useWallet } from '@/hooks/useWallet'
import { useAuthStore } from '@/store/authStore'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { UserRole } from '@/types'

// 3 Main Roles (Admin automatically detects which account)
const ROLES = [
  {
    role: UserRole.PATIENT,
    name: 'Patient',
    icon: Users,
    description: 'View personal medical records and organ requests',
    color: 'from-green-500 to-green-600',
    expectedAddress: '0xE72D820147576dBD3C4E5b806e4195654C4557dA'
  },
  {
    role: UserRole.DOCTOR,
    name: 'Doctor',
    icon: Stethoscope,
    description: 'Access medical records and patient management',
    color: 'from-blue-500 to-blue-600',
    expectedAddress: '0x3163A00111011af736dC11C253C854BEEd3768ac'
  },
  {
    role: UserRole.ADMIN,
    name: 'Admin',
    icon: Crown,
    description: 'System administration and user management',
    color: 'from-purple-500 to-purple-600',
    expectedAddresses: [
      '0x31f29a8490C37b3AB3831a9CE8c8964482D79668', // Admin 1
      '0xd06BdFdfe11e5C7f09e5deBd109d1B5810190997'  // Admin 2
    ]
  }
]

export function ConnectWallet() {
  const { connect, error, address, signer } = useWallet()
  const { isAuthenticated, login } = useAuthStore()
  const [isAuthenticating, setIsAuthenticating] = useState(false)
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null)
  const navigate = useNavigate()

  // Redirect if already authenticated
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  // Check if address matches role expectations
  const isValidAddressForRole = (addr: string, role: UserRole): boolean => {
    const roleConfig = ROLES.find(r => r.role === role)
    if (!roleConfig) return false
    
    const lowerAddr = addr.toLowerCase()
    
    if (roleConfig.expectedAddress) {
      return lowerAddr === roleConfig.expectedAddress.toLowerCase()
    }
    
    if (roleConfig.expectedAddresses) {
      return roleConfig.expectedAddresses.some(
        expectedAddr => lowerAddr === expectedAddr.toLowerCase()
      )
    }
    
    return false
  }

  // Handle role selection - this will open MetaMask automatically
  const handleRoleSelect = async (roleConfig: typeof ROLES[0]) => {
    console.log(`🔥 [DEBUG] User clicked ${roleConfig.name} role`)
    console.log('🔥 [DEBUG] Window.ethereum available:', !!window.ethereum)
    console.log('🔥 [DEBUG] Window.ethereum type:', typeof window.ethereum)
    
    setSelectedRole(roleConfig.role)
    setIsAuthenticating(true)

    // Add a small delay to ensure state updates
    await new Promise(resolve => setTimeout(resolve, 100))

    try {
      // Check if MetaMask is available
      if (!window.ethereum) {
        console.error('🔥 [DEBUG] MetaMask not found!')
        alert('MetaMask is not installed. Please install MetaMask extension.')
        setSelectedRole(null)
        setIsAuthenticating(false)
        return
      }

      console.log('🔥 [DEBUG] About to request accounts...')
      
      // Direct MetaMask account request - this MUST open MetaMask
      const accounts = await window.ethereum.request({
        method: 'eth_requestAccounts'
      })
      
      console.log('🔥 [DEBUG] Accounts received:', accounts)
      
      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts found. Please unlock MetaMask.')
      }

      console.log('🔥 [DEBUG] Calling connect() hook...')
      // Also connect with our wallet hook for state management
      const connectResult = await connect()
      console.log('🔥 [DEBUG] Connect result:', connectResult)
      
      console.log('🔥 [DEBUG] MetaMask connection successful!')
      
      // The auto-authentication will be triggered by the address change
      
    } catch (error: any) {
      console.error('🔥 [DEBUG] Connection failed:', error)
      console.error('🔥 [DEBUG] Error code:', error.code)
      console.error('🔥 [DEBUG] Error message:', error.message)
      
      // Show user-friendly error message
      if (error.code === 4001) {
        alert('Connection cancelled. Please try again and approve the connection in MetaMask.')
      } else if (error.code === -32002) {
        alert('MetaMask is already processing a request. Please check MetaMask extension.')
      } else if (error.message.includes('MetaMask is not installed')) {
        alert('MetaMask is not installed. Please install the MetaMask browser extension and try again.')
      } else {
        alert(`Failed to connect to MetaMask: ${error.message}`)
      }
      
      setSelectedRole(null)
      setIsAuthenticating(false)
    }
  }

  // Auto-authenticate when connected with correct account
  const handleAutoAuthenticate = async () => {
    if (!selectedRole || !address || !signer || isAuthenticating) return

    // Check if current address is valid for selected role
    if (!isValidAddressForRole(address, selectedRole)) {
      const roleInfo = ROLES.find(r => r.role === selectedRole)
      alert(`Please select the correct ${roleInfo?.name} account in MetaMask and try again.`)
      setSelectedRole(null)
      return
    }

    setIsAuthenticating(true)
    
    try {
      const roleInfo = ROLES.find(r => r.role === selectedRole)!
      
      console.log(`[ConnectWallet] Authenticating as ${roleInfo.name}...`)
      
      // Create authentication message
      const message = `Welcome to MedLink!

Please sign this message to authenticate.

Role: ${roleInfo.name}
Address: ${address}
Time: ${new Date().toISOString()}

This will not cost any gas.`
      
      // Request signature
      const signature = await signer.signMessage(message)
      
      // Create user object
      const user = {
        id: address,
        walletAddress: address,
        role: selectedRole,
        isVerified: true,
        signature: signature,
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString()
      }
      
      // Log in user
      login(user, signature)
      
      // Navigate to appropriate dashboard
      const dashboardPath = getDashboardPath(selectedRole)
      navigate(dashboardPath)
      
    } catch (error: any) {
      console.error('Authentication failed:', error)
      alert('Authentication failed. Please try again.')
      setSelectedRole(null)
    } finally {
      setIsAuthenticating(false)
    }
  }

  // Auto-authenticate when address changes and matches expected
  if (selectedRole && address && !isAuthenticating && isValidAddressForRole(address, selectedRole)) {
    handleAutoAuthenticate()
  }

  const getDashboardPath = (role: UserRole) => {
    switch (role) {
      case UserRole.DOCTOR:
        return '/dashboard/doctor'
      case UserRole.ADMIN:
        return '/dashboard/admin'
      case UserRole.PATIENT:
      default:
        return '/dashboard/patient'
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white flex items-center justify-center p-4">
      <div className="max-w-2xl w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto w-16 h-16 bg-gradient-to-r from-blue-500 to-green-500 rounded-full flex items-center justify-center mb-4">
            <Wallet className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Welcome to MedLink</h1>
          <p className="text-gray-600">
            Choose your role to connect with MetaMask and access your dashboard
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-center">
              {isAuthenticating ? 'Connecting...' : 'Select Your Role'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <p className="text-red-800 text-sm">{error}</p>
              </div>
            )}

            {isAuthenticating && selectedRole && (
              <div className="text-center p-4 bg-blue-50 rounded-lg">
                <LoadingSpinner size="sm" className="mx-auto mb-2" />
                <p className="text-sm text-blue-600 font-medium">
                  Opening MetaMask...
                </p>
                <p className="text-xs text-blue-500 mt-1">
                  Please select your account in MetaMask extension
                </p>
              </div>
            )}

            <div className="space-y-3">
              <p className="text-sm font-medium text-gray-700 mb-4">Select your role to continue:</p>
              
              {/* MetaMask Detection & Installation Check */}
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                <h3 className="font-medium text-yellow-800 mb-2">🔧 MetaMask Status Check:</h3>
                <button
                  onClick={() => {
                    console.log('� Checking MetaMask...')
                    console.log('Window.ethereum:', !!window.ethereum)
                    console.log('Window.ethereum type:', typeof window.ethereum)
                    console.log('Navigator.userAgent:', navigator.userAgent)
                    
                    if (!window.ethereum) {
                      alert(`❌ MetaMask NOT FOUND!\n\n1. Install MetaMask extension from metamask.io\n2. Refresh this page\n3. Try again`)
                    } else {
                      alert(`✅ MetaMask DETECTED!\n\nType: ${typeof window.ethereum}\nNow trying to connect...`)
                      
                      // Try multiple connection methods
                      window.ethereum.request({ method: 'eth_requestAccounts' })
                        .then(accounts => {
                          alert(`🎉 SUCCESS! Connected to: ${accounts[0]}`)
                        })
                        .catch(error => {
                          alert(`❌ Connection failed: ${error.message}\n\nCode: ${error.code}`)
                        })
                    }
                  }}
                  className="w-full p-2 bg-yellow-600 hover:bg-yellow-700 text-white rounded text-sm font-medium"
                >
                  � Check MetaMask Installation
                </button>
              </div>
              
              {ROLES.map((roleConfig, index) => {
                const Icon = roleConfig.icon
                const isLoading = isAuthenticating && selectedRole === roleConfig.role
                
                return (
                  <button
                    key={index}
                    onClick={async () => {
                      console.log(`🔥 [DIRECT] Clicked ${roleConfig.name}`)
                      
                      // Multiple MetaMask detection methods
                      if (!window.ethereum) {
                        alert(`❌ MetaMask Required!\n\n📥 INSTALLATION STEPS:\n1. Go to metamask.io\n2. Download & install MetaMask extension\n3. Create/import wallet\n4. Refresh this page\n5. Click ${roleConfig.name} again`)
                        window.open('https://metamask.io/download/', '_blank')
                        return
                      }

                      try {
                        console.log('🔌 Requesting MetaMask connection...')
                        
                        // Method 1: Standard request
                        const accounts = await window.ethereum.request({ 
                          method: 'eth_requestAccounts' 
                        })
                        
                        console.log('✅ Connected accounts:', accounts)
                        alert(`🎉 ${roleConfig.name} Connected!\n\n🔗 Account: ${accounts[0]}\n\n✨ Now redirecting to dashboard...`)
                        
                        // Here we would normally authenticate and redirect
                        // For now, just show success
                        
                      } catch (error: any) {
                        console.error('❌ Connection failed:', error)
                        
                        if (error.code === 4001) {
                          alert(`❌ Connection Cancelled\n\nYou declined the connection request.\nClick ${roleConfig.name} again and approve the connection.`)
                        } else if (error.code === -32002) {
                          alert(`⏳ MetaMask Busy\n\nMetaMask is already processing a request.\nCheck your MetaMask extension and try again.`)
                        } else {
                          alert(`❌ Connection Error\n\nError: ${error.message}\nCode: ${error.code}\n\nTry refreshing the page.`)
                        }
                      }
                    }}
                    disabled={isAuthenticating}
                    className={`w-full p-4 rounded-lg border-2 transition-all duration-200 text-left hover:shadow-md ${
                      isLoading
                        ? 'border-blue-500 bg-blue-50 shadow-md'
                        : 'border-gray-200 hover:border-gray-400 bg-white hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center space-x-4">
                      <div className={`p-3 rounded-lg bg-gradient-to-r ${roleConfig.color} flex-shrink-0`}>
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="text-base font-semibold text-gray-900">
                              {roleConfig.name}
                            </h3>
                            <p className="text-sm text-gray-600 mt-1">
                              {roleConfig.description}
                            </p>
                          </div>
                          
                          {isLoading && (
                            <div className="flex items-center text-blue-600">
                              <LoadingSpinner size="sm" className="mr-2" />
                              <span className="text-sm">Opening MetaMask...</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="text-center text-sm text-gray-500 space-y-2">
              <p className="flex items-center justify-center space-x-1">
                <span>🔗</span>
                <span>All operations create real transactions on Ganache blockchain</span>
              </p>
              <p className="text-xs text-gray-400">
                Make sure Ganache is running on localhost:7545 and MetaMask is installed
              </p>
            </div>
          </CardContent>
        </Card>

        {/* MetaMask Installation Guide */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="font-medium text-blue-800 mb-2">🦊 Don't have MetaMask?</h3>
          <div className="text-sm text-blue-700 space-y-2">
            <p><strong>Quick Setup:</strong></p>
            <ol className="list-decimal list-inside space-y-1 ml-2">
              <li>Go to <a href="https://metamask.io/download/" target="_blank" rel="noopener noreferrer" className="underline">metamask.io/download</a></li>
              <li>Install MetaMask browser extension</li>
              <li>Create or import your wallet</li>
              <li>Add Ganache network (localhost:7545, Chain ID: 5777)</li>
              <li>Import your Ganache accounts using private keys</li>
              <li>Refresh this page and try again</li>
            </ol>
            <button
              onClick={() => window.open('https://metamask.io/download/', '_blank')}
              className="mt-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-medium"
            >
              📥 Download MetaMask Now
            </button>
          </div>
        </div>

        <div className="text-center">
          <p className="text-sm text-gray-500 mb-2">
            🔗 All operations create real transactions on Ganache blockchain
          </p>
          <p className="text-xs text-gray-400">
            Make sure Ganache is running on localhost:7545
          </p>
        </div>
      </div>
    </div>
  )
}