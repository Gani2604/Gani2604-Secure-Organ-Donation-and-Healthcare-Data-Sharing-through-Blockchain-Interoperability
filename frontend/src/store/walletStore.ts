import { create } from 'zustand'
import { ethers } from 'ethers'

interface WalletState {
  address: string | null
  provider: ethers.providers.Web3Provider | null
  signer: ethers.providers.JsonRpcSigner | null
  chainId: number | null
  isConnected: boolean
  isConnecting: boolean
  isInitialized: boolean
  error: string | null
}

interface WalletActions {
  /**
   * Attempts to connect to the injected Ethereum provider (MetaMask).
   * Returns true on success, false on failure. Any user-facing error message
   * is stored in state.error.
   */
  connect: () => Promise<boolean>
  disconnect: () => void
  switchNetwork: (chainId: number) => Promise<void>
  setError: (error: string | null) => void
  initialize: () => Promise<boolean>
  reset: () => void
  isMetaMaskInstalled: () => boolean
  getNetworkName: (chainId: number) => string
  truncateAddress: (address: string) => string
}

type WalletStore = WalletState & WalletActions

export const useWalletStore = create<WalletStore>()((set, get) => ({
  // Initial State
  address: null,
  provider: null,
  signer: null,
  chainId: null,
  isConnected: false,
  isConnecting: false,
  isInitialized: false,
  error: null,

  // Auto-reconnect functionality
  initialize: async () => {
    const currentState = get()
    
    // Prevent duplicate initialization
    if (currentState.isInitialized) {
      console.log('[walletStore] Already initialized, skipping...')
      return currentState.isConnected
    }

    console.log('[walletStore] Initializing wallet store...')
    
    // Mark as initialized to prevent duplicate calls
    set({ isInitialized: true })
    
    // Check if MetaMask is installed
    if (!window.ethereum) {
      console.log('[walletStore] MetaMask not detected')
      return false
    }

    // Check if previously connected
    try {
      const accounts = await window.ethereum.request({ method: 'eth_accounts' })
      if (accounts && accounts.length > 0) {
        console.log('[walletStore] Previous connection detected, auto-reconnecting...')
        return await get().connect()
      }
    } catch (error) {
      console.warn('[walletStore] Failed to check previous connection:', error)
    }
    
    return false
  },

  // Actions
  connect: async () => {
    console.log('[walletStore] connect() invoked')
    
    // Prevent multiple simultaneous connection attempts
    const currentState = get()
    if (currentState.isConnecting) {
      console.log('[walletStore] Already connecting, skipping duplicate call')
      return false
    }
    if (currentState.isConnected) {
      console.log('[walletStore] Already connected')
      return true
    }
    
    if (!window.ethereum) {
      set({ error: 'MetaMask is not installed' })
      console.warn('[walletStore] No injected provider found')
      return false
    }

    try {
      set({ isConnecting: true, error: null })
      console.log('[walletStore] Requesting accounts...')

      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' })
      console.log('[walletStore] Accounts returned:', accounts)

      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts returned from provider')
      }

      const provider = new ethers.providers.Web3Provider(window.ethereum)
      const signer = provider.getSigner()
      const network = await provider.getNetwork()
      console.log('[walletStore] Network:', network)

      set({
        address: accounts[0],
        provider,
        signer,
        chainId: Number(network.chainId),
        isConnected: true,
        error: null
      })

      // Register listeners only once per session (avoid duplicates)
      // Simple guard: if already connected earlier, listeners already set.
      if (!(window as any)._medlinkWalletListenersAdded) {
        window.ethereum.on('accountsChanged', (accounts: string[]) => {
          console.log('[walletStore] accountsChanged', accounts)
          if (accounts.length === 0) {
            get().disconnect()
          } else {
            set({ address: accounts[0] })
          }
        })
        window.ethereum.on('chainChanged', (chainId: string) => {
          console.log('[walletStore] chainChanged', chainId)
          set({ chainId: parseInt(chainId, 16) })
        })
        ;(window as any)._medlinkWalletListenersAdded = true
      }

      console.log('[walletStore] Wallet connected successfully')
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to connect wallet'
      console.error('[walletStore] connect error:', message, error)
      set({ error: message, isConnected: false })
      return false
    } finally {
      set({ isConnecting: false })
    }
  },

  disconnect: () => {
    // Remove event listeners
    if (window.ethereum) {
      window.ethereum.removeAllListeners('accountsChanged')
      window.ethereum.removeAllListeners('chainChanged')
    }

    set({
      address: null,
      provider: null,
      signer: null,
      chainId: null,
      isConnected: false,
      isConnecting: false,
      error: null
    })
  },

  reset: () => {
    set({
      address: null,
      provider: null,
      signer: null,
      chainId: null,
      isConnected: false,
      isConnecting: false,
      isInitialized: false,
      error: null
    })
  },

  switchNetwork: async (targetChainId: number) => {
    if (!window.ethereum) {
      set({ error: 'MetaMask is not installed' })
      return
    }

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: `0x${targetChainId.toString(16)}` }]
      })
    } catch (error: any) {
      // Chain doesn't exist, add it
      if (error.code === 4902) {
        // This would need network details for adding new networks
        set({ error: 'Network not configured' })
      } else {
        set({ error: error.message })
      }
    }
  },

  setError: (error: string | null) => {
    set({ error })
  },

  // Utility methods
  isMetaMaskInstalled: () => {
    return typeof window !== 'undefined' && !!window.ethereum?.isMetaMask
  },

  getNetworkName: (chainId: number) => {
    const networks: Record<number, string> = {
      1: 'Ethereum Mainnet',
      11155111: 'Sepolia Testnet',
      1337: 'Ganache CLI',
      5777: 'Ganache GUI'
    }
    return networks[chainId] || `Chain ${chainId}`
  },

  truncateAddress: (address: string) => {
    if (!address) return ''
    return `${address.slice(0, 6)}...${address.slice(-4)}`
  }
}))

// Extend window interface for TypeScript
declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: any[] }) => Promise<any>
      on: (event: string, callback: (data: any) => void) => void
      removeAllListeners: (event?: string) => void
      isMetaMask?: boolean
    }
  }
}