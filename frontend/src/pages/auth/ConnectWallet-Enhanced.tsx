import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Wallet, Shield, Users, UserCheck, Crown, AlertCircle, Stethoscope } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useWallet } from '@/hooks/useWallet'
import { useAuthStore } from '@/store/authStore'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { UserRole } from '@/types'

// Your exact MetaMask accounts
const USER_ACCOUNTS = {
  doctor: {
    address: '0x3163A00111011af736dC11C253C854BEEd3768ac',
    role: UserRole.DOCTOR,
    name: 'Doctor Account',
    icon: Stethoscope,
    description: 'Medical professional dashboard'
  },
  patient: {
    address: '0xE72D820147576dBD3C4E5b806e4195654C4557dA',
    role: UserRole.PATIENT,
    name: 'Patient Account',
    icon: Users,
    description: 'Patient medical records'
  },
  admin1: {
    address: '0x31f29a8490C37b3AB3831a9CE8c8964482D79668',
    role: UserRole.ADMIN,
    name: 'Admin Account (Primary)',
    icon: Crown,
    description: 'System administration'
  },
  admin2: {
    address: '0xd06BdFdfe11e5C7f09e5deBd109d1B5810190997',
    role: UserRole.ADMIN,
    name: 'Admin Account (Secondary)',
    icon: Shield,
    description: 'System administration'
  }
}

export function ConnectWallet() {
  const { connect, isConnected, isConnecting, error, address, signer } = useWallet()
  const { isAuthenticated, login } = useAuthStore()
  const [isAuthenticating, setIsAuthenticating] = useState(false)
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null)
  const [showAccountSelection, setShowAccountSelection] = useState(false)
  const navigate = useNavigate()

  // Redirect if already authenticated
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  // Get account info from address
  const getAccountInfo = (address: string) => {
    return Object.values(USER_ACCOUNTS).find(
      account => account.address.toLowerCase() === address.toLowerCase()
    )
  }

  // Get current connected account info
  const currentAccount = address ? getAccountInfo(address) : null

  const handleConnect = async () => {
    if (!isConnected) {
      const success = await connect()
      if (success) {
        setShowAccountSelection(true)
      }
    } else {
      setShowAccountSelection(true)
    }
  }

  const handleAccountSelect = (accountKey: string) => {
    const account = USER_ACCOUNTS[accountKey as keyof typeof USER_ACCOUNTS]
    setSelectedAccount(account.address)
  }

  const handleAuthenticate = async () => {
    if (!selectedAccount || !address || !signer) return

    // Check if current address matches selected account
    if (address.toLowerCase() !== selectedAccount.toLowerCase()) {
      const accountInfo = getAccountInfo(selectedAccount)
      alert(`Please switch to ${accountInfo?.name} in MetaMask:\n${selectedAccount}`)
      return
    }

    setIsAuthenticating(true)
    
    try {
      const accountInfo = getAccountInfo(address)!
      
      // Create authentication message
      const message = `Welcome to MedLink!

Please sign this message to authenticate.

Account: ${accountInfo.name}
Address: ${address}
Role: ${accountInfo.role}
Time: ${new Date().toISOString()}

This will not cost any gas.`
      
      // Request signature
      const signature = await signer.signMessage(message)
      
      // Create user object
      const user = {
        id: address,
        walletAddress: address,
        role: accountInfo.role,
        isVerified: true,
        signature: signature,
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString()
      }
      
      // Log in user
      login(user, signature)
      
      // Navigate to appropriate dashboard
      const dashboardPath = getDashboardPath(accountInfo.role)
      navigate(dashboardPath)
      
    } catch (error: any) {
      console.error('Authentication failed:', error)
      alert('Authentication failed. Please try again.')
    } finally {
      setIsAuthenticating(false)
    }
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

  const formatAddress = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white flex items-center justify-center p-4">
      <div className="max-w-lg w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto w-16 h-16 bg-gradient-to-r from-blue-500 to-green-500 rounded-full flex items-center justify-center mb-4">
            <Wallet className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Connect Your Wallet</h1>
          <p className="text-gray-600">
            Select your MetaMask account to access MedLink
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-center">
              {showAccountSelection ? 'Select Your Account' : 'Get Started'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <p className="text-red-800 text-sm">{error}</p>
              </div>
            )}

            {!showAccountSelection ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                    <Shield className="w-5 h-5 text-blue-600" />
                    <span className="text-sm text-gray-700">Secure blockchain authentication</span>
                  </div>
                  <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                    <Users className="w-5 h-5 text-green-600" />
                    <span className="text-sm text-gray-700">Role-based dashboard access</span>
                  </div>
                  <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                    <AlertCircle className="w-5 h-5 text-purple-600" />
                    <span className="text-sm text-gray-700">Real blockchain transactions</span>
                  </div>
                </div>

                <Button 
                  onClick={handleConnect}
                  disabled={isConnecting}
                  className="w-full"
                  size="lg"
                >
                  {isConnecting ? (
                    <>
                      <LoadingSpinner size="sm" className="mr-2" />
                      Connecting...
                    </>
                  ) : (
                    'Connect MetaMask'
                  )}
                </Button>
              </>
            ) : (
              <>
                {address && (
                  <div className="text-center mb-4 p-3 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-600 font-medium">Connected Wallet:</p>
                    <p className="text-sm font-mono text-blue-800">{formatAddress(address)}</p>
                    {currentAccount && (
                      <p className="text-sm text-blue-600 mt-1">
                        ✓ {currentAccount.name} - {currentAccount.description}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-4">
                  <p className="text-sm text-gray-600 text-center font-medium">
                    Your MetaMask Accounts:
                  </p>
                  
                  {Object.entries(USER_ACCOUNTS).map(([key, account]) => {
                    const Icon = account.icon
                    const isSelected = selectedAccount === account.address
                    const isCurrentWallet = address?.toLowerCase() === account.address.toLowerCase()
                    
                    return (
                      <button
                        key={key}
                        onClick={() => handleAccountSelect(key)}
                        className={`w-full p-4 rounded-lg border text-left transition-all ${
                          isSelected 
                            ? 'border-blue-500 bg-blue-50' 
                            : 'border-gray-200 hover:border-gray-300 bg-white'
                        } ${isCurrentWallet ? 'ring-2 ring-green-500' : ''}`}
                      >
                        <div className="flex items-center space-x-3">
                          <div className={`p-2 rounded-lg ${
                            isCurrentWallet 
                              ? 'bg-green-100 text-green-600'
                              : isSelected 
                                ? 'bg-blue-100 text-blue-600'
                                : 'bg-gray-100 text-gray-600'
                          }`}>
                            <Icon size={20} />
                          </div>
                          
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="font-medium text-gray-900">{account.name}</p>
                                <p className="text-sm text-gray-600">{account.description}</p>
                                <p className="text-xs font-mono text-gray-500 mt-1">
                                  {formatAddress(account.address)}
                                </p>
                              </div>
                              
                              {isCurrentWallet && (
                                <div className="text-green-600">
                                  <UserCheck size={20} />
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>

                {!currentAccount && (
                  <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div className="flex items-center text-yellow-800">
                      <AlertCircle className="w-4 h-4 mr-2" />
                      <div className="text-sm">
                        <strong>Unknown Account:</strong> Please switch to one of your configured accounts in MetaMask.
                      </div>
                    </div>
                  </div>
                )}

                <Button 
                  onClick={handleAuthenticate}
                  disabled={!currentAccount || isAuthenticating}
                  className="w-full mt-4"
                  size="lg"
                >
                  {isAuthenticating ? (
                    <>
                      <LoadingSpinner size="sm" className="mr-2" />
                      Authenticating...
                    </>
                  ) : !currentAccount ? (
                    'Select Correct Account in MetaMask'
                  ) : (
                    `Continue as ${currentAccount.role}`
                  )}
                </Button>
              </>
            )}
          </CardContent>
        </Card>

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