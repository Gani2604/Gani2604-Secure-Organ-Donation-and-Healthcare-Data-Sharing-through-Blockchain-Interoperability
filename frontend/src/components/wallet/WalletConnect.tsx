import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Wallet, AlertCircle, Loader2, CheckCircle, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useWallet } from '@/hooks/useWallet'
import { useAuthStore } from '@/store/authStore'
import { useToast } from '@/components/ui/notification'
import { cn } from '@/lib/utils'

interface WalletConnectButtonProps {
  onConnected?: () => void
  className?: string
  size?: 'sm' | 'lg' | 'default'
  variant?: 'default' | 'outline' | 'ghost'
  showDetails?: boolean
}

export function WalletConnectButton({ 
  onConnected, 
  className,
  size = 'default',
  variant = 'default',
  showDetails = true
}: WalletConnectButtonProps) {
  const { 
    connect, 
    disconnect, 
    address, 
    isConnected, 
    isConnecting, 
    error, 
    networkName,
    truncateAddress,
    isCorrectNetwork,
    isMetaMaskInstalled
  } = useWallet()
  
  const { isAuthenticated } = useAuthStore()
  const navigate = useNavigate()
  const [isDisconnecting, setIsDisconnecting] = useState(false)
  const { success, error: showError } = useToast()

  const handleConnect = async () => {
    if (!isMetaMaskInstalled) {
      showError('MetaMask Required', 'Please install MetaMask to connect your wallet')
      window.open('https://metamask.io/download/', '_blank')
      return
    }

    try {
      const connected = await connect()
      if (connected) {
        success('Wallet Connected', `Connected to ${truncateAddress()}`)
        onConnected?.()
      }
    } catch (err) {
      showError('Connection Failed', 'Failed to connect wallet')
    }
  }

  const handleDisconnect = async () => {
    setIsDisconnecting(true)
    try {
      disconnect()
      success('Wallet Disconnected', 'Successfully disconnected from wallet')
    } catch (err) {
      showError('Disconnection Failed', 'Failed to disconnect wallet')
    } finally {
      setIsDisconnecting(false)
    }
  }

  if (!isMetaMaskInstalled) {
    return (
      <Card className={cn('border-orange-200 bg-orange-50', className)}>
        <CardContent className="p-4">
          <div className="flex items-center space-x-3">
            <AlertCircle className="h-5 w-5 text-orange-500" />
            <div className="flex-1">
              <p className="text-sm font-medium text-orange-800">MetaMask Required</p>
              <p className="text-xs text-orange-600">Please install MetaMask to connect</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.open('https://metamask.io/download/', '_blank')}
              className="border-orange-300 text-orange-700 hover:bg-orange-100"
            >
              Install
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Connected but not authenticated - show role selection prompt
  if (isConnected && address && !isAuthenticated) {
    return (
      <Card className={cn('border-blue-200 bg-blue-50', className)}>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Users className="h-5 w-5 text-blue-500" />
              <div>
                <p className="text-sm font-medium text-blue-800">
                  Wallet Connected
                </p>
                <p className="text-xs text-blue-600">
                  {truncateAddress()} • {networkName}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => navigate('/auth/connect')}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Select Role
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Authenticated state
  if (isConnected && address && isAuthenticated) {
    return (
      <Card className={cn('border-green-200 bg-green-50', className)}>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <CheckCircle className="h-5 w-5 text-green-500" />
              <div>
                <p className="text-sm font-medium text-green-800">
                  {truncateAddress()}
                </p>
                {showDetails && (
                  <div className="flex items-center space-x-2 text-xs text-green-600">
                    <span>{networkName}</span>
                    {!isCorrectNetwork && (
                      <span className="rounded bg-yellow-100 px-1 py-0.5 text-yellow-700">
                        Wrong Network
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleDisconnect}
              disabled={isDisconnecting}
              className="border-green-300 text-green-700 hover:bg-green-100"
            >
              {isDisconnecting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                'Disconnect'
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className={cn('border-red-200 bg-red-50', className)}>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <AlertCircle className="h-5 w-5 text-red-500" />
              <div>
                <p className="text-sm font-medium text-red-800">Connection Error</p>
                <p className="text-xs text-red-600">{error}</p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleConnect}
              disabled={isConnecting}
              className="border-red-300 text-red-700 hover:bg-red-100"
            >
              Retry
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Button
      onClick={handleConnect}
      disabled={isConnecting}
      size={size}
      variant={variant}
      className={cn('flex items-center space-x-2', className)}
    >
      {isConnecting ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Wallet className="h-4 w-4" />
      )}
      <span>{isConnecting ? 'Connecting...' : 'Connect Wallet'}</span>
    </Button>
  )
}

// Simplified wallet status indicator
export function WalletStatus() {
  const { address, isConnected, networkName, truncateAddress, isCorrectNetwork } = useWallet()

  if (!isConnected || !address) return null

  return (
    <div className="flex items-center space-x-2 rounded-lg bg-gray-100 px-3 py-1.5 text-sm">
      <div className="h-2 w-2 rounded-full bg-green-400"></div>
      <span className="font-medium">{truncateAddress()}</span>
      <span className="text-gray-500">•</span>
      <span className={cn(
        'text-xs',
        isCorrectNetwork ? 'text-gray-600' : 'text-yellow-600 font-medium'
      )}>
        {networkName}
        {!isCorrectNetwork && ' (Switch Required)'}
      </span>
    </div>
  )
}

// Network verification component
export function NetworkGuard({ children }: { children: React.ReactNode }) {
  const { isConnected, isCorrectNetwork, switchToGanache, chainId } = useWallet()

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <Wallet className="h-12 w-12 text-gray-400 mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">Wallet Not Connected</h3>
        <p className="text-gray-600 mb-4">Please connect your wallet to continue</p>
        <WalletConnectButton />
      </div>
    )
  }

  if (!isCorrectNetwork) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <AlertCircle className="h-12 w-12 text-yellow-500 mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">Wrong Network</h3>
        <p className="text-gray-600 mb-4">
          Please switch to Ganache or Sepolia network to use MedLink
        </p>
        <div className="space-y-2">
          <p className="text-sm text-gray-500">Current: Chain {chainId}</p>
          <Button onClick={switchToGanache}>
            Switch to Ganache
          </Button>
        </div>
      </div>
    )
  }

  return <>{children}</>
}