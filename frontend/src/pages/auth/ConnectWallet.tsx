import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Wallet, Users, Crown, Stethoscope } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

import { useAuthStore } from '@/store/authStore'
import { useWalletStore } from '@/store/walletStore'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { UserRole } from '@/types'

// Your exact wallet addresses from Ganache (normalized to lowercase for comparison)
// IMPORTANT: These MUST match the addresses in your MetaMask exactly!
const ACCOUNT_MAPPING = {
  '0xe72d820147576dbd3c4e5b806e4195654c4557da': { role: UserRole.PATIENT, name: 'Patient' },
  '0x3163a00111011af736dc11c253c854beed3768ac': { role: UserRole.DOCTOR, name: 'Doctor' },
  '0x31f29a8490c37b3ab3831a9ce8c8964482d79668': { role: UserRole.ADMIN, name: 'Admin' }
}

// 3 roles for UI
const ROLES = [
  {
    role: UserRole.PATIENT,
    name: 'Patient',
    icon: Users,
    description: 'View personal medical records and organ requests',
    color: 'from-green-500 to-green-600'
  },
  {
    role: UserRole.DOCTOR,
    name: 'Doctor',
    icon: Stethoscope,
    description: 'Access medical records and patient management',
    color: 'from-blue-500 to-blue-600'
  },
  {
    role: UserRole.ADMIN,
    name: 'Admin',
    icon: Crown,
    description: 'System administration and user management',
    color: 'from-purple-500 to-purple-600'
  }
]

export function ConnectWallet() {
  const navigate = useNavigate()
  const { login, isAuthenticated } = useAuthStore()
  const walletStore = useWalletStore()
  const [isConnecting, setIsConnecting] = useState(false)

  // Redirect if already authenticated
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  // FORCE MetaMask to open when role button is clicked
  const handleRoleClick = async (roleConfig: typeof ROLES[0]) => {
    // Prevent double-clicking
    if (isConnecting) {
      console.log('⚠️ Already connecting, please wait...')
      return
    }
    
    setIsConnecting(true)

    try {
      console.log(`\n� ============================================`)
      console.log(`🔵 [${roleConfig.name}] Button clicked!`)
      console.log(`🔵 Timestamp: ${new Date().toISOString()}`)
      console.log(`🔵 ============================================\n`)

      // Check MetaMask availability
      if (!window.ethereum) {
        alert('❌ MetaMask not detected!\n\nPlease install MetaMask extension and try again.')
        setIsConnecting(false)
        return
      }

      console.log('✅ window.ethereum detected:', !!window.ethereum)
      console.log('✅ isMetaMask:', window.ethereum.isMetaMask)
      
      console.log('\n🦊 🦊 🦊 CALLING METAMASK NOW! 🦊 🦊 🦊')
      console.log('📞 window.ethereum.request({ method: "eth_requestAccounts" })')
      console.log('⏰ MetaMask popup should appear NOW!\n')
      
      // DIRECT CALL - This is the OFFICIAL way to open MetaMask
      // According to MetaMask docs, this MUST open the popup
      const accounts = await window.ethereum.request({ 
        method: 'eth_requestAccounts' 
      }) as string[]
      
      console.log('✅ ✅ ✅ MetaMask responded! Accounts received:', accounts)

      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts returned from MetaMask')
      }

      const address = accounts[0]
      console.log(`✅ MetaMask connected to address: ${address}`)
      
      // Normalize address for comparison (case-insensitive)
      const normalizedAddress = address.toLowerCase()
      console.log(`🔍 Normalized address: ${normalizedAddress}`)

      // Check if account matches our system
      const accountInfo = ACCOUNT_MAPPING[normalizedAddress as keyof typeof ACCOUNT_MAPPING]
      
      if (!accountInfo) {
        const errorMessage = `
❌ Account Not Registered!

You connected with: ${address}
Normalized: ${normalizedAddress}

This account is not registered in the system.

✅ To fix this, you have 2 options:

OPTION 1: Switch to a registered account in MetaMask
OPTION 2: Add this account to the system

Currently registered accounts:
${Object.entries(ACCOUNT_MAPPING).map(([addr, info]) => `• ${info.name}: ${addr}`).join('\n')}

Please choose the correct account in MetaMask that matches your role.
        `.trim()
        
        alert(errorMessage)
        console.error('❌ Account not found in mapping')
        console.log('🔍 Available accounts:', ACCOUNT_MAPPING)
        setIsConnecting(false)
        return
      }

      console.log(`🎯 Account recognized as: ${accountInfo.name} (${accountInfo.role})`)

      // IMPORTANT: Update wallet store so ProtectedRoute knows we're connected
      await walletStore.connect()
      console.log('✅ Wallet store updated')

      // Store wallet address in localStorage for axios interceptor
      localStorage.setItem('medlink_wallet_address', address)
      console.log('✅ Wallet address stored in localStorage:', address)

      // Get JWT token from backend
      let token = 'metamask-authenticated'; // Default for development
      
      try {
        // Call backend login endpoint to get real JWT
        const loginResponse = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            walletAddress: address,
            signature: 'dev-signature', // In production, get real signature
            message: `Sign this message to authenticate with MedLink: ${address}`
          })
        });

        if (loginResponse.ok) {
          const loginData = await loginResponse.json();
          if (loginData.success && loginData.token) {
            // Strip any quotes from the token response
            token = String(loginData.token).replace(/^["']|["']$/g, '').trim();
            console.log('✅ Received JWT token from backend:', token.slice(0, 20) + '...');
            console.debug('STORED TOKEN:', token.slice(0, 8) + '...');
          } else {
            console.warn('⚠️ Backend login succeeded but no token returned, using dev token');
          }
        } else {
          console.warn('⚠️ Backend login failed, using dev token for development mode');
        }
      } catch (loginError) {
        console.error('❌ Error getting JWT from backend:', loginError);
        console.log('⚠️ Falling back to dev token');
      }

      // IMPORTANT: Don't clear the session - just update it
      // This prevents "wallet disconnected" errors when switching roles
      const user = {
        id: address,
        walletAddress: address,
        role: accountInfo.role,
        isVerified: true,
        signature: 'metamask-authenticated',
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString()
      }

      // Login user with the token (this updates the session, doesn't clear it)
      login(user, token)
      console.log('✅ User logged in with token:', token.slice(0, 20) + '...')

      // Test debug endpoint to verify token is sent correctly
      try {
        const debugResponse = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/debug/token`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (debugResponse.ok) {
          const debugData = await debugResponse.json();
          console.log('🔍 Debug token endpoint response:', debugData);
        }
      } catch (debugError) {
        console.warn('⚠️ Debug endpoint check failed (non-critical):', debugError);
      }

      // Navigate to correct dashboard
      const dashboardPath = getDashboardPath(accountInfo.role)
      console.log(`🚀 Navigating to: ${dashboardPath}`)
      navigate(dashboardPath)

    } catch (error: any) {
      console.error('❌ Connection failed:', error)
      
      if (error.code === 4001) {
        alert('Connection cancelled. Please try again and approve the MetaMask connection.')
      } else {
        alert(`Connection failed: ${error.message}`)
      }
    } finally {
      setIsConnecting(false)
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
    <div className="min-h-screen relative flex items-center justify-center p-4">
      {/* Full Page Background Image */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: 'url(/hero-rbac.jpg)',
        }}
      >
        {/* Dark overlay for better text readability */}
        <div className="absolute inset-0 bg-[#0B1E3D]/80 backdrop-blur-sm"></div>
      </div>
      
      {/* Fullscreen MetaMask Opening Overlay */}
      {isConnecting && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full mx-4 text-center shadow-2xl">
            <div className="mb-6">
              <div className="mx-auto w-20 h-20 bg-gradient-to-r from-orange-400 to-orange-600 rounded-full flex items-center justify-center mb-4 animate-pulse">
                <Wallet className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Opening MetaMask...</h2>
              <p className="text-gray-600 mb-4">
                Please check your browser for the MetaMask popup
              </p>
              <div className="flex items-center justify-center space-x-2 text-sm text-orange-600">
                <LoadingSpinner size="sm" />
                <span className="font-medium">Waiting for account selection...</span>
              </div>
            </div>
            <div className="border-t pt-4">
              <p className="text-xs text-gray-500">
                🦊 Look for the MetaMask fox icon in your browser toolbar
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-2xl w-full space-y-8 relative z-10">
        <div className="text-center">
          <img src="/logo-white.svg" alt="MedLink" className="mx-auto w-20 h-20 mb-4" />
          <h1 className="text-4xl font-bold text-white mb-2">Welcome to MedLink</h1>
          <p className="text-blue-100 text-lg">
            Choose your role to connect with MetaMask and access your dashboard
          </p>
        </div>

        <Card className="bg-white/95 backdrop-blur-md shadow-2xl border-0">
          <CardHeader>
            <CardTitle className="text-center text-2xl text-gray-900">
              Select Your Role
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">

            <div className="space-y-3">
              <p className="text-sm font-medium text-gray-700 mb-4">Select your role to continue:</p>
              
              {ROLES.map((roleConfig, index) => {
                const Icon = roleConfig.icon
                
                return (
                  <button
                    key={index}
                    onClick={() => handleRoleClick(roleConfig)}
                    disabled={isConnecting}
                    className="w-full p-5 rounded-lg border-2 transition-all duration-200 text-left hover:shadow-xl hover:scale-105 border-gray-200 hover:border-gray-400 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center space-x-4">
                      <div className={`p-3 rounded-lg bg-gradient-to-r ${roleConfig.color} flex-shrink-0`}>
                        <Icon className="w-6 h-6 text-white" />
                      </div>
                      
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900">
                          {roleConfig.name}
                        </h3>
                        <p className="text-sm text-gray-600 mt-1">
                          {roleConfig.description}
                        </p>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="text-center text-sm text-gray-500 space-y-2 pt-4 border-t">
              <p className="flex items-center justify-center space-x-1">
                <span>🔗</span>
                <span>All operations create real transactions on Ganache blockchain</span>
              </p>
              <p className="text-xs text-gray-400">
                Make sure Ganache is running on localhost:7545 and MetaMask is connected
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}