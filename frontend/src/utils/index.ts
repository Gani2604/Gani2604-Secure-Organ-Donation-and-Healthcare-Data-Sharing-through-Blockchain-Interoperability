import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Wallet address formatting
export function truncateAddress(address: string, startLength = 6, endLength = 4): string {
  if (!address) return ''
  if (address.length <= startLength + endLength) return address
  return `${address.slice(0, startLength)}...${address.slice(-endLength)}`
}

// Blood type compatibility
export function isBloodTypeCompatible(donorType: string, recipientType: string): boolean {
  const compatibility: Record<string, string[]> = {
    'O_NEG': ['O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS'],
    'O_POS': ['O_POS', 'A_POS', 'B_POS', 'AB_POS'],
    'A_NEG': ['A_NEG', 'A_POS', 'AB_NEG', 'AB_POS'],
    'A_POS': ['A_POS', 'AB_POS'],
    'B_NEG': ['B_NEG', 'B_POS', 'AB_NEG', 'AB_POS'],
    'B_POS': ['B_POS', 'AB_POS'],
    'AB_NEG': ['AB_NEG', 'AB_POS'],
    'AB_POS': ['AB_POS']
  }
  
  return compatibility[donorType]?.includes(recipientType) || false
}

// Date formatting
export function formatDate(date: string | Date, format: 'short' | 'long' = 'short'): string {
  const d = new Date(date)
  
  if (format === 'long') {
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }
  
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

// File size formatting
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes'
  
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// Transaction hash formatting
export function formatTxHash(hash: string): string {
  return truncateAddress(hash, 10, 8)
}

// Status badge styling
export function getStatusColor(status: string): string {
  const statusColors: Record<string, string> = {
    PENDING: 'status-pending',
    VERIFIED: 'status-verified', 
    ACTIVE: 'status-active',
    REJECTED: 'status-rejected',
    COMPLETED: 'status-verified',
    CANCELLED: 'status-rejected',
    MATCHED: 'status-active',
    APPROVED: 'status-verified'
  }
  
  return statusColors[status] || 'bg-gray-100 text-gray-800'
}

// Generate random ID
export function generateId(): string {
  return Math.random().toString(36).substr(2, 9)
}

// Debounce function
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout
  
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => func.apply(null, args), delay)
  }
}

// Local storage helpers
export const storage = {
  get: (key: string) => {
    try {
      const item = localStorage.getItem(key)
      return item ? JSON.parse(item) : null
    } catch {
      return null
    }
  },
  
  set: (key: string, value: any) => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Handle storage errors gracefully
    }
  },
  
  remove: (key: string) => {
    try {
      localStorage.removeItem(key)
    } catch {
      // Handle storage errors gracefully
    }
  }
}

// Error message extraction
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  if (error && typeof error === 'object' && 'message' in error) {
    return (error as { message: string }).message
  }
  return 'An unknown error occurred'
}

// Validation helpers
export function isValidEthereumAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address)
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

// Copy to clipboard
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Fallback for older browsers
    try {
      const textArea = document.createElement('textarea')
      textArea.value = text
      document.body.appendChild(textArea)
      textArea.select()
      document.execCommand('copy')
      document.body.removeChild(textArea)
      return true
    } catch {
      return false
    }
  }
}

// Chain ID to network name mapping
export function getNetworkName(chainId: number): string {
  const networks: Record<number, string> = {
    1: 'Ethereum Mainnet',
    5: 'Goerli Testnet',
    11155111: 'Sepolia Testnet',
    1337: 'Localhost',
    5777: 'Ganache'
  }
  
  return networks[chainId] || `Unknown Network (${chainId})`
}

// Re-export constants
export { STORAGE_KEYS } from './constants'