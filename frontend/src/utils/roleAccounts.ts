/**
 * Role-based Ganache account mapping
 * Maps each role to specific Ganache accounts for testing
 */

import { UserRole } from '@/types'

// Ganache accounts (matched to actual running Ganache and your MetaMask accounts)
export const ROLE_ACCOUNTS = {
  [UserRole.DOCTOR]: {
    address: '0x3163A00111011af736dC11C253C854BEEd3768ac', // Your Doctor MetaMask account
    name: 'Doctor Account',
    description: 'Medical professional with patient management access'
  },
  [UserRole.PATIENT]: {
    address: '0xE72D820147576dBD3C4E5b806e4195654C4557dA', // Your Patient MetaMask account  
    name: 'Patient Account', 
    description: 'Patient with access to personal medical records'
  },
  [UserRole.ADMIN]: {
    address: '0x31f29a8490C37b3AB3831a9CE8c8964482D79668', // Your Admin1 MetaMask account
    name: 'Admin Account',
    description: 'System administrator with full access'
  }
} as const

// Additional admin account for multi-admin support
export const ADMIN2_ACCOUNT = {
  address: '0xd06BdFdfe11e5C7f09e5deBd109d1B5810190997', // Your Admin2 MetaMask account
  name: 'Admin2 Account', 
  description: 'Secondary system administrator'
}

/**
 * Get the expected account address for a given role
 */
export function getRoleAccount(role: UserRole) {
  return ROLE_ACCOUNTS[role]
}

/**
 * Check if current account matches the selected role
 */
export function isCorrectRoleAccount(currentAddress: string | null, role: UserRole): boolean {
  if (!currentAddress) return false
  
  const roleAccount = getRoleAccount(role)
  return currentAddress.toLowerCase() === roleAccount.address.toLowerCase()
}

/**
 * Get role from current account address (including Admin2 support)
 */
export function getRoleFromAccount(address: string | null): UserRole | null {
  if (!address) return null
  
  const lowerAddress = address.toLowerCase()
  
  // Check regular role accounts
  for (const [role, account] of Object.entries(ROLE_ACCOUNTS)) {
    if (account.address.toLowerCase() === lowerAddress) {
      return role as UserRole
    }
  }
  
  // Check Admin2 account (also maps to ADMIN role)
  if (ADMIN2_ACCOUNT.address.toLowerCase() === lowerAddress) {
    return UserRole.ADMIN
  }
  
  return null
}

/**
 * Check if address is a valid admin account (includes both Admin1 and Admin2)
 */
export function isAdminAccount(address: string | null): boolean {
  if (!address) return false
  
  const lowerAddress = address.toLowerCase()
  return (
    ROLE_ACCOUNTS[UserRole.ADMIN].address.toLowerCase() === lowerAddress ||
    ADMIN2_ACCOUNT.address.toLowerCase() === lowerAddress
  )
}

/**
 * Request MetaMask to switch to a specific account
 * Note: MetaMask doesn't support programmatic account switching,
 * but we can guide the user to select the correct account
 */
export async function requestAccountSwitch(role: UserRole): Promise<boolean> {
  if (!window.ethereum) {
    throw new Error('MetaMask is not installed')
  }

  const roleAccount = getRoleAccount(role)
  
  try {
    // Request accounts to open MetaMask account selector
    const accounts = await window.ethereum.request({
      method: 'eth_requestAccounts'
    })
    
    // Check if the selected account matches the role
    if (accounts && accounts.length > 0) {
      const selectedAccount = accounts[0]
      
      if (isCorrectRoleAccount(selectedAccount, role)) {
        console.log(`✅ Correct ${role} account selected:`, selectedAccount)
        return true
      } else {
        console.log(`❌ Wrong account selected. Expected ${roleAccount.address} for ${role}, got ${selectedAccount}`)
        
        // Show user guidance
        throw new Error(
          `Please select the ${roleAccount.name} (${roleAccount.address.slice(0, 6)}...${roleAccount.address.slice(-4)}) in MetaMask for ${role} role.`
        )
      }
    }
    
    return false
  } catch (error: any) {
    console.error('Failed to request account switch:', error)
    throw error
  }
}

/**
 * Format account address for display
 */
export function formatAccountAddress(address: string): string {
  if (!address) return ''
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}