import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { User, UserRole } from '@/types'
import { storage } from '@/utils'
import { STORAGE_KEYS } from '@/utils/constants'
import { websocketService } from '@/services/websocket'
import { apiService } from '@/services/api'

// Request notification permission on module load
if ('Notification' in window && Notification.permission === 'default') {
  Notification.requestPermission();
}

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
}

interface AuthActions {
  login: (user: User, token: string) => void
  logout: () => void
  updateUser: (updates: Partial<User>) => void
  setLoading: (loading: boolean) => void
  initializeAuth: () => void
}

type AuthStore = AuthState & AuthActions

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      // Initial State
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,

      // Actions
      login: (user: User, token: string) => {
        // Normalize token: strip quotes and whitespace
        const normalizedToken = String(token).replace(/^["']|["']$/g, '').trim();
        console.log('[AuthStore] Login called with token:', normalizedToken.slice(0, 20) + '...');
        console.debug('STORED TOKEN:', normalizedToken.slice(0, 8) + '...');
        
        set({
          user,
          token: normalizedToken,
          isAuthenticated: true,
          isLoading: false
        })
        
        // Store token in multiple places for compatibility (raw token only, no Bearer prefix)
        storage.set(STORAGE_KEYS.AUTH_TOKEN, normalizedToken);
        localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, normalizedToken); // medlink_auth_token
        localStorage.setItem('token', normalizedToken); // Legacy compatibility
        
        // Store wallet address for axios interceptor
        if (user.walletAddress) {
          storage.set(STORAGE_KEYS.WALLET_ADDRESS, user.walletAddress);
          localStorage.setItem('medlink_wallet_address', user.walletAddress);
        }
        
        // Set token in API service
        apiService.setAuthToken(normalizedToken);
        console.log('[AuthStore] Token set in API service');
        console.log('[AuthStore] Token stored in localStorage with keys:', STORAGE_KEYS.AUTH_TOKEN);
        
        // Connect to WebSocket with authentication
        console.log('[AuthStore] Connecting to WebSocket...');
        websocketService.connect(normalizedToken);
      },

      logout: () => {
        // Disconnect WebSocket
        websocketService.disconnect()
        
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoading: false
        })
        storage.remove(STORAGE_KEYS.AUTH_TOKEN)
        storage.remove(STORAGE_KEYS.WALLET_ADDRESS)
      },

      updateUser: (updates: Partial<User>) => {
        const currentUser = get().user
        if (currentUser) {
          set({
            user: { ...currentUser, ...updates }
          })
        }
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading })
      },

      initializeAuth: () => {
        const token = storage.get(STORAGE_KEYS.AUTH_TOKEN)
        const walletAddress = storage.get(STORAGE_KEYS.WALLET_ADDRESS)
        
        if (token && walletAddress) {
          // Validate token and restore user session
          // This would typically involve an API call to verify the token
          set({ isLoading: true })
          
          // For now, we'll just set the authenticated state
          // In a real app, you'd validate the token with the backend
          setTimeout(() => {
            set({
              token,
              isAuthenticated: true,
              isLoading: false,
              user: {
                id: walletAddress,
                walletAddress,
                role: UserRole.PATIENT, // Default role, should come from API
                isVerified: false,
                createdAt: new Date().toISOString()
              }
            })
          }, 1000)
        }
      }
    }),
    {
      name: 'medlink-auth',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated
      })
    }
  )
)