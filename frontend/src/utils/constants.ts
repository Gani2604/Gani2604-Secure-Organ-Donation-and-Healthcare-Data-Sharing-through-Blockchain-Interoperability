import { ContractAddresses } from '@/types'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
export const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:5000'

export const BLOCKCHAIN_CONFIG = {
  GANACHE_URL: import.meta.env.VITE_GANACHE_URL || 'http://127.0.0.1:8545',
  SEPOLIA_URL: import.meta.env.VITE_SEPOLIA_URL || '',
  NETWORK: import.meta.env.VITE_BLOCKCHAIN_NETWORK || 'ganache'
}

export const CONTRACT_ADDRESSES: ContractAddresses = {
  // Defaults match the backend Ganache deployment (backend/.env)
  MedLinkAccessControl: import.meta.env.VITE_ACCESS_CONTROL_ADDRESS || '0x06089dCD1102203B50fC8A35c8e8bBD961F60363',
  DonorRegistry: import.meta.env.VITE_DONOR_REGISTRY_ADDRESS || '0xbA1F05b9A14F69Ff8609096f10ebd2aBaA28FDa2',
  EHRRegistry: import.meta.env.VITE_EHR_REGISTRY_ADDRESS || '0x5aB1a2B7a01B45648DAEB8dC039c31995EDDaBA3',
  OrganAllocation: import.meta.env.VITE_ORGAN_ALLOCATION_ADDRESS || '0x16697A5659A0927f6370FC17077CE3Ce99504a8C'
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