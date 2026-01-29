import { ContractAddresses } from '@/types'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
export const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:5000'

export const BLOCKCHAIN_CONFIG = {
  GANACHE_URL: import.meta.env.VITE_GANACHE_URL || 'http://127.0.0.1:8545',
  SEPOLIA_URL: import.meta.env.VITE_SEPOLIA_URL || '',
  NETWORK: import.meta.env.VITE_BLOCKCHAIN_NETWORK || 'ganache'
}

export const CONTRACT_ADDRESSES: ContractAddresses = {
  MedLinkAccessControl: import.meta.env.VITE_ACCESS_CONTROL_ADDRESS || '0xCfEB869F69431e42cdB54A4F4f105C19C080A601',
  DonorRegistry: import.meta.env.VITE_DONOR_REGISTRY_ADDRESS || '0x254dffcd3277C0b1660F6d42EFbB754edaBAbC2B', 
  EHRRegistry: import.meta.env.VITE_EHR_REGISTRY_ADDRESS || '0xD833215cBcc3f914bD1C9ece3EE7BF8B14f841bb',
  OrganAllocation: import.meta.env.VITE_ORGAN_ALLOCATION_ADDRESS || '0xC89Ce4735882C9F0f0FE26686c53074E09B0D550'
}

export const IPFS_CONFIG = {
  GATEWAY: import.meta.env.VITE_IPFS_GATEWAY || 'https://gateway.pinata.cloud/ipfs/',
  API_URL: import.meta.env.VITE_IPFS_API_URL || 'https://api.pinata.cloud'
}

export const APP_CONFIG = {
  NAME: import.meta.env.VITE_APP_NAME || 'MedLink',
  VERSION: import.meta.env.VITE_APP_VERSION || '1.0.0',
  DEBUG: import.meta.env.VITE_DEBUG_MODE === 'true'
}

// Chain IDs
export const CHAIN_IDS = {
  GANACHE_CLI: 1337,      // Ganache CLI default
  GANACHE_GUI: 5777,      // Ganache GUI workspace (as configured)
  GANACHE: 5777,          // Primary Ganache network ID
  SEPOLIA: 11155111,
  MAINNET: 1
} as const

// Blood type options
export const BLOOD_TYPE_OPTIONS = [
  { value: 'A_POS', label: 'A+' },
  { value: 'A_NEG', label: 'A-' },
  { value: 'B_POS', label: 'B+' },
  { value: 'B_NEG', label: 'B-' },
  { value: 'AB_POS', label: 'AB+' },
  { value: 'AB_NEG', label: 'AB-' },
  { value: 'O_POS', label: 'O+' },
  { value: 'O_NEG', label: 'O-' }
]

// Organ type options
export const ORGAN_TYPE_OPTIONS = [
  { value: 'HEART', label: 'Heart' },
  { value: 'KIDNEY', label: 'Kidney' },
  { value: 'LIVER', label: 'Liver' },
  { value: 'LUNG', label: 'Lung' },
  { value: 'PANCREAS', label: 'Pancreas' },
  { value: 'INTESTINE', label: 'Intestine' },
  { value: 'CORNEA', label: 'Cornea' },
  { value: 'TISSUE', label: 'Tissue' },
  { value: 'BONE_MARROW', label: 'Bone Marrow' }
]

// Status colors
export const STATUS_COLORS = {
  PENDING: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  VERIFIED: 'bg-green-100 text-green-800 border-green-300',
  ACTIVE: 'bg-blue-100 text-blue-800 border-blue-300',
  REJECTED: 'bg-red-100 text-red-800 border-red-300',
  COMPLETED: 'bg-green-100 text-green-800 border-green-300',
  CANCELLED: 'bg-red-100 text-red-800 border-red-300',
  MATCHED: 'bg-blue-100 text-blue-800 border-blue-300',
  APPROVED: 'bg-green-100 text-green-800 border-green-300',
  INACTIVE: 'bg-gray-100 text-gray-800 border-gray-300',
  REVOKED: 'bg-red-100 text-red-800 border-red-300'
}

// Local storage keys
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'medlink_auth_token',
  WALLET_ADDRESS: 'medlink_wallet_address', 
  USER_PREFERENCES: 'medlink_user_preferences',
  THEME: 'medlink_theme'
}