import { useEffect, useCallback, useRef } from 'react'
import { useWalletStore } from '@/store/walletStore'
import { useAuthStore } from '@/store/authStore'
import { CHAIN_IDS } from '@/utils/constants'

export function useWallet() {
  const {
    address,
    provider,
    signer,
    chainId,
    isConnected,
    isConnecting,
    error,
    connect: connectWallet,
    disconnect: disconnectWallet,
    switchNetwork,
    setError,
    initialize,
    isMetaMaskInstalled,
    getNetworkName,
    truncateAddress
  } = useWalletStore()

  const { logout } = useAuthStore()
  const initializeRef = useRef(false)

  // Initialize wallet connection on mount
  useEffect(() => {
    const initializeWallet = async () => {
      if (initializeRef.current) return
      initializeRef.current = true
      
      console.log('[useWallet] Initializing wallet connection...')
      await initialize()
    }

    initializeWallet()
  }, [])

  // Handle wallet disconnection
  const handleDisconnect = useCallback(() => {
    disconnectWallet()
    logout()
  }, [disconnectWallet, logout])

  // Check if on correct network
  const isCorrectNetwork = useCallback(() => {
    return chainId === CHAIN_IDS.GANACHE || 
           chainId === CHAIN_IDS.GANACHE_CLI || 
           chainId === CHAIN_IDS.GANACHE_GUI || 
           chainId === CHAIN_IDS.SEPOLIA
  }, [chainId])

  // Switch to Ganache network
  const switchToGanache = useCallback(async () => {
    try {
      await switchNetwork(CHAIN_IDS.GANACHE)
    } catch (error) {
      console.error('Failed to switch to Ganache:', error)
    }
  }, [switchNetwork])

  // Switch to Sepolia network  
  const switchToSepolia = useCallback(async () => {
    try {
      await switchNetwork(CHAIN_IDS.SEPOLIA)
    } catch (error) {
      console.error('Failed to switch to Sepolia:', error)
    }
  }, [switchNetwork])

  // Sign message for authentication
  const signMessage = useCallback(async (message: string) => {
    if (!signer) {
      throw new Error('Wallet not connected')
    }

    try {
      const signature = await signer.signMessage(message)
      return signature
    } catch (error) {
      throw new Error('Failed to sign message')
    }
  }, [signer])

  // Get balance
  const getBalance = useCallback(async () => {
    if (!provider || !address) {
      return null
    }

    try {
      const balance = await provider.getBalance(address)
      return balance
    } catch (error) {
      console.error('Failed to get balance:', error)
      return null
    }
  }, [provider, address])

  return {
    // State
    address,
    provider,
    signer,
    chainId,
    isConnected,
    isConnecting,
    error,

    // Actions
    connect: connectWallet,
    disconnect: handleDisconnect,
    switchNetwork,
    switchToGanache,
    switchToSepolia,
    signMessage,
    getBalance,
    setError,

    // Utilities
    isCorrectNetwork: isCorrectNetwork(),
    networkName: getNetworkName(chainId || 0),
    truncateAddress: (addr?: string) => truncateAddress(addr || address || ''),
    isMetaMaskInstalled: isMetaMaskInstalled()
  }
}