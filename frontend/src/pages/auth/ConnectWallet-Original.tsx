import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Wallet, Shield, Users, User, UserCheck, Crown, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useWallet } from '@/hooks/useWallet'
import { useAuthStore } from '@/store/authStore'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { UserRole } from '@/types'
import { 
  getRoleAccount, 
  isCorrectRoleAccount, 
  requestAccountSwitch,
  formatAccountAddress,
  getRoleFromAccount,
  isAdminAccount,
  ADMIN2_ACCOUNT
} from '@/utils/roleAccounts'

export function ConnectWallet() {
  const { connect, isConnected, isConnecting, error, address, signer } = useWallet()
  const { isAuthenticated, login } = useAuthStore()
  const [isAuthenticating, setIsAuthenticating] = useState(false)
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null)
  const [showRoleSelection, setShowRoleSelection] = useState(false)
  const navigate = useNavigate()

  // Redirect if already authenticated
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  const handleConnect = async () => {
    if (!isConnected) {
      const success = await connect()
      if (success) {
        // Show role selection after successful wallet connection
        setShowRoleSelection(true)
      }
    } else if (showRoleSelection) {
      // Handle role selection and authentication
      await handleAuthenticate()
    } else {
      // Already connected, show role selection
      setShowRoleSelection(true)
    }
  }

  const handleAuthenticate = async () => {
    if (!selectedRole || !address || !signer) return

    setIsAuthenticating(true)
    console.log('[ConnectWallet] Authenticating with role:', selectedRole, 'Address:', address)
    
    try {
      // Create challenge message for authentication
      const timestamp = Date.now()
      const nonce = Math.random().toString(36).substring(7)
      const message = `Welcome to MedLink!

Please sign this message to authenticate your wallet.

Address: ${address}
Role: ${selectedRole}
Timestamp: ${timestamp}
Nonce: ${nonce}

This request will not trigger a blockchain transaction or cost any gas fees.`
      
      console.log('[ConnectWallet] Requesting signature for authentication message')
      
      // Request signature from MetaMask
      const signature = await signer.signMessage(message)
      console.log('[ConnectWallet] Authentication signature received')
      
      // In a real application, you would send this to your backend for verification
      // The backend would verify the signature matches the address and create a JWT
      
      // For demo purposes, create a mock JWT token
      const payload = {
        address: address,
        role: selectedRole,
        timestamp: timestamp,
        nonce: nonce
      }
      
      // Mock JWT (in production, this would come from your backend)
      const jwt = btoa(JSON.stringify({
        header: { alg: 'HS256', typ: 'JWT' },
        payload: payload,
        signature: signature.slice(0, 32) // Use part of signature as mock JWT signature
      }))
      
      // Create authenticated user
      const user = {
        id: address,
        walletAddress: address,
        role: selectedRole,
        isVerified: true,
        signature: signature,
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString()
      }
      
      console.log('[ConnectWallet] User authenticated successfully, creating session')
      
      // Store authentication token and user data
      login(user, `jwt.${jwt}`)
      
      // Show success notification
      console.log('[ConnectWallet] Authentication complete, redirecting to dashboard')
      
      // Navigate to appropriate dashboard
      const dashboardPath = getDashboardPath(selectedRole)
      navigate(dashboardPath, { replace: true })
      
    } catch (error: any) {
      console.error('[ConnectWallet] Authentication failed:', error)
      setIsAuthenticating(false)
      
      // Handle specific error types
      if (error.code === 4001) {
        // User rejected the signature
        console.log('[ConnectWallet] User rejected signature request')
      } else if (error.code === -32603) {
        // Internal error
        console.error('[ConnectWallet] Internal wallet error:', error.message)
      } else {
        console.error('[ConnectWallet] Unknown authentication error:', error)
      }
    }
  }

  const handleRoleSelect = async (role: UserRole) => {
    setSelectedRole(role)
    
    // Check if current account matches the role
    if (!isCorrectRoleAccount(address, role)) {
      const roleAccount = getRoleAccount(role)
      
      // Show account switching prompt
      try {
        setIsAuthenticating(true)
        console.log(`[ConnectWallet] Requesting account switch for ${role} role`)
        console.log(`[ConnectWallet] Expected account: ${roleAccount.address}`)
        console.log(`[ConnectWallet] Current account: ${address}`)
        
        // Request MetaMask to open account selector
        await requestAccountSwitch(role)
        
        // Wait a bit for account change to propagate
        await new Promise(resolve => setTimeout(resolve, 1000))
        
        console.log(`[ConnectWallet] Account switch completed for ${role}`)
        
      } catch (error: any) {
        console.error(`[ConnectWallet] Account switch failed for ${role}:`, error)
        
        // Show user-friendly error message
        alert(`Please select the correct account in MetaMask:\n\n${roleAccount.name}\nAddress: ${formatAccountAddress(roleAccount.address)}\n\n${error.message || 'Account switching failed'}`)
      } finally {
        setIsAuthenticating(false)
      }
    } else {
      console.log(`[ConnectWallet] Correct account already selected for ${role}`)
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

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto w-16 h-16 bg-gradient-to-r from-blue-500 to-green-500 rounded-full flex items-center justify-center mb-4">
            <Wallet className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Connect Your Wallet</h1>
          <p className="text-gray-600">
            Securely access MedLink with your Web3 wallet
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-center">
              {showRoleSelection ? 'Select Your Role' : 'Get Started'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <p className="text-red-800 text-sm">{error}</p>
              </div>
            )}

            {!showRoleSelection ? (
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
                <div className="text-center mb-4">
                  <p className="text-sm text-gray-600">Connected:</p>
                  <p className="text-sm font-mono bg-gray-100 p-2 rounded">
                    {address?.slice(0, 6)}...{address?.slice(-4)}
                  </p>
                </div>

                <div className="space-y-3">
                  <p className="text-sm text-gray-600 text-center">Choose your role to continue:</p>
                  
                  <div className="space-y-2">
                    {Object.values(UserRole).map((role) => {
                      const roleAccount = getRoleAccount(role)
                      const isCurrentRole = selectedRole === role
                      const isCorrectAccount = isCorrectRoleAccount(address, role)
                      
                      return (
                        <Button
                          key={role}
                          variant={isCurrentRole ? "default" : "outline"}
                          className={`w-full justify-start relative ${
                            isCurrentRole && isCorrectAccount 
                              ? "border-green-500 bg-green-50 hover:bg-green-100" 
                              : ""
                          }`}
                          onClick={() => handleRoleSelect(role)}
                          disabled={isAuthenticating}
                        >
                          <div className="flex items-center w-full">
                            <div className="flex items-center flex-1">
                              {role === UserRole.PATIENT && <Users className="w-4 h-4 mr-2" />}
                              {role === UserRole.DOCTOR && <Shield className="w-4 h-4 mr-2" />}
                              {role === UserRole.ADMIN && <Crown className="w-4 h-4 mr-2" />}
                              
                              <div className="text-left">
                                <div className="font-medium">
                                  {role.charAt(0).toUpperCase() + role.slice(1)}
                                </div>
                                <div className="text-xs opacity-70">
                                  {formatAccountAddress(roleAccount.address)}
                                </div>
                              </div>
                            </div>
                            
                            {isCurrentRole && isCorrectAccount && (
                              <UserCheck className="w-4 h-4 ml-2 text-green-600" />
                            )}
                          </div>
                        </Button>
                      )
                    })}
                  </div>

                  <Button 
                    onClick={handleAuthenticate}
                    disabled={!selectedRole || isAuthenticating || !isCorrectRoleAccount(address, selectedRole)}
                    className="w-full mt-4"
                    size="lg"
                  >
                    {isAuthenticating ? (
                      <>
                        <LoadingSpinner size="sm" className="mr-2" />
                        {selectedRole && !isCorrectRoleAccount(address, selectedRole) 
                          ? 'Switching Account...' 
                          : 'Authenticating...'
                        }
                      </>
                    ) : selectedRole && !isCorrectRoleAccount(address, selectedRole) ? (
                      <>
                        <AlertCircle className="w-4 h-4 mr-2" />
                        Select Correct Account in MetaMask
                      </>
                    ) : (
                      'Authenticate'
                    )}
                  </Button>
                  
                  {selectedRole && !isCorrectRoleAccount(address, selectedRole) && (
                    <div className="mt-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <div className="flex items-center text-yellow-800">
                        <AlertCircle className="w-4 h-4 mr-2 flex-shrink-0" />
                        <div className="text-sm">
                          <div className="font-medium">Account Mismatch</div>
                          <div>Please select the {getRoleAccount(selectedRole).name} in MetaMask</div>
                          <div className="font-mono text-xs mt-1">
                            Expected: {formatAccountAddress(getRoleAccount(selectedRole).address)}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <div className="text-center text-sm text-gray-500">
          <p>Don't have MetaMask? <a href="https://metamask.io" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Download here</a></p>
        </div>
      </div>
    </div>
  )
}