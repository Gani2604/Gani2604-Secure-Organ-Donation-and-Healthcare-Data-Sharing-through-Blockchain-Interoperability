import { createContext, useContext, useEffect, ReactNode } from 'react'
import { useWalletStore } from '@/store/walletStore'
import { useAuthStore } from '@/store/authStore'
import { useToast } from '@/components/ui/notification'

interface WalletContextType {
  isInitialized: boolean
}

const WalletContext = createContext<WalletContextType | null>(null)

interface WalletProviderProps {
  children: ReactNode
}

export function WalletProvider({ children }: WalletProviderProps) {
  const { initialize, disconnect, isInitialized } = useWalletStore()
  const { logout } = useAuthStore()
  const { info, error } = useToast()

  useEffect(() => {
    let mounted = true

    const initializeWallet = async () => {
      // Prevent duplicate initialization calls in React StrictMode
      if (isInitialized) {
        console.log('[WalletProvider] Wallet already initialized, skipping...')
        return
      }

      console.log('[WalletProvider] Initializing wallet...')
      
      // Initialize wallet connection
      const wasConnected = await initialize()
      
      if (!mounted) return

      // Only show notification if wallet was actually reconnected
      if (wasConnected) {
        info('Wallet Reconnected', 'Successfully reconnected to your wallet')
      }
    }

    // Set up MetaMask event listeners
    const setupEventListeners = () => {
      if (!window.ethereum) return

      const handleAccountsChanged = (accounts: string[]) => {
        console.log('[WalletProvider] Accounts changed:', accounts)
        
        if (accounts.length === 0) {
          // User disconnected wallet
          info('Wallet Disconnected', 'Wallet has been disconnected')
          disconnect()
          logout()
        } else {
          // User switched accounts
          info('Account Switched', `Switched to account ${accounts[0].slice(0, 6)}...`)
          // The wallet store will handle the account change
        }
      }

      const handleChainChanged = (chainId: string) => {
        console.log('[WalletProvider] Chain changed:', chainId)
        const networkId = parseInt(chainId, 16)
        
        // Show network change notification
        info('Network Changed', `Switched to network ${networkId}`)
        
        // Reload the page to reset any network-specific state
        // This is recommended by MetaMask documentation
        window.location.reload()
      }

      const handleConnect = (connectInfo: { chainId: string }) => {
        console.log('[WalletProvider] Wallet connected:', connectInfo)
        info('Wallet Connected', 'Successfully connected to MetaMask')
      }

      const handleDisconnect = (disconnectError: { code: number; message: string }) => {
        console.log('[WalletProvider] Wallet disconnected:', disconnectError)
        
        // Handle different disconnect scenarios
        if (disconnectError.code === 4001) {
          // User rejected connection
          info('Connection Rejected', 'Wallet connection was rejected')
        } else {
          // Other disconnect reasons
          error('Wallet Disconnected', 'Wallet connection was lost')
        }
        
        disconnect()
        logout()
      }

      // Add event listeners
      window.ethereum.on('accountsChanged', handleAccountsChanged)
      window.ethereum.on('chainChanged', handleChainChanged)
      window.ethereum.on('connect', handleConnect)
      window.ethereum.on('disconnect', handleDisconnect)

      // Cleanup function
      return () => {
        if (window.ethereum && window.ethereum.removeAllListeners) {
          window.ethereum.removeAllListeners('accountsChanged')
          window.ethereum.removeAllListeners('chainChanged')
          window.ethereum.removeAllListeners('connect')
          window.ethereum.removeAllListeners('disconnect')
        }
      }
    }

    // Initialize wallet and set up listeners
    initializeWallet()
    const cleanup = setupEventListeners()

    // Cleanup on unmount
    return () => {
      mounted = false
      cleanup?.()
    }
  }, [initialize, disconnect, logout, info, error, isInitialized])

  // Handle page visibility changes to reconnect if needed
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (!document.hidden && window.ethereum) {
        // Page became visible, check if wallet is still connected
        try {
          const accounts = await window.ethereum.request({ method: 'eth_accounts' })
          const { isConnected } = useWalletStore.getState()
          
          if (accounts.length === 0 && isConnected) {
            // Wallet was disconnected while page was hidden
            console.log('[WalletProvider] Wallet disconnected while away')
            disconnect()
            logout()
          }
        } catch (error) {
          console.warn('[WalletProvider] Failed to check wallet status:', error)
        }
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [disconnect, logout])

  return (
    <WalletContext.Provider value={{ isInitialized: true }}>
      {children}
    </WalletContext.Provider>
  )
}

export function useWalletContext() {
  const context = useContext(WalletContext)
  if (!context) {
    throw new Error('useWalletContext must be used within a WalletProvider')
  }
  return context
}