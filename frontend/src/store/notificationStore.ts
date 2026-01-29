import { create } from 'zustand'
import { nanoid } from 'nanoid'

export type NotificationType = 'success' | 'error' | 'warning' | 'info' | 'pending'

export interface Notification {
  id: string
  type: NotificationType
  title: string
  message?: string
  duration?: number
  persistent?: boolean
  txHash?: string
  blockNumber?: number
  gasUsed?: string
  action?: {
    label: string
    onClick: () => void
  }
}

interface NotificationState {
  notifications: Notification[]
  recentNotifications: Set<string>
}

interface NotificationActions {
  addNotification: (notification: Omit<Notification, 'id'>) => string
  removeNotification: (id: string) => void
  clearAll: () => void
  updateNotification: (id: string, updates: Partial<Notification>) => void
  
  // Transaction-specific helpers
  addTransactionPending: (txHash: string, title: string) => string
  updateTransactionSuccess: (id: string, blockNumber?: number, gasUsed?: string) => void
  updateTransactionError: (id: string, error: string) => void
}

type NotificationStore = NotificationState & NotificationActions

export const useNotificationStore = create<NotificationStore>((set, get) => ({
  notifications: [],
  recentNotifications: new Set(),

  addNotification: (notification) => {
    // Create a unique key for duplicate detection
    const notificationKey = `${notification.type}-${notification.title}-${notification.message || ''}`
    
    // Prevent duplicate notifications within 2 seconds
    const currentState = get()
    if (currentState.recentNotifications.has(notificationKey)) {
      console.log('[NotificationStore] Preventing duplicate notification:', notificationKey)
      return '' // Return empty string to indicate no notification was added
    }

    const id = nanoid()
    const newNotification: Notification = {
      id,
      duration: 5000, // Default 5 seconds
      persistent: false,
      ...notification
    }

    set((state) => ({
      notifications: [...state.notifications, newNotification],
      recentNotifications: new Set([...state.recentNotifications, notificationKey])
    }))

    // Auto-remove if not persistent
    if (!newNotification.persistent && newNotification.duration && newNotification.duration > 0) {
      setTimeout(() => {
        get().removeNotification(id)
      }, newNotification.duration)
    }

    // Remove from recent notifications after 2 seconds to allow new notifications
    setTimeout(() => {
      set((state) => {
        const newRecent = new Set(state.recentNotifications)
        newRecent.delete(notificationKey)
        return { recentNotifications: newRecent }
      })
    }, 2000)

    return id
  },

  removeNotification: (id) => {
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id)
    }))
  },

  clearAll: () => {
    set({ 
      notifications: [],
      recentNotifications: new Set()
    })
  },

  updateNotification: (id, updates) => {
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, ...updates } : n
      )
    }))
  },

  // Transaction helpers
  addTransactionPending: (txHash, title) => {
    return get().addNotification({
      type: 'pending',
      title,
      message: `Transaction submitted: ${txHash.slice(0, 10)}...`,
      txHash,
      persistent: true,
      action: {
        label: 'View on Explorer',
        onClick: () => {
          // In a real app, this would open the block explorer
          console.log('View transaction:', txHash)
        }
      }
    })
  },

  updateTransactionSuccess: (id, blockNumber, gasUsed) => {
    get().updateNotification(id, {
      type: 'success',
      message: `Transaction confirmed${blockNumber ? ` in block ${blockNumber}` : ''}${gasUsed ? ` (Gas: ${gasUsed})` : ''}`,
      persistent: false,
      duration: 8000,
      blockNumber,
      gasUsed
    })
  },

  updateTransactionError: (id, error) => {
    get().updateNotification(id, {
      type: 'error',
      message: `Transaction failed: ${error}`,
      persistent: false,
      duration: 10000
    })
  }
}))

// Convenience hooks
export const useNotifications = () => {
  const notifications = useNotificationStore((state) => state.notifications)
  const addNotification = useNotificationStore((state) => state.addNotification)
  const removeNotification = useNotificationStore((state) => state.removeNotification)
  const clearAll = useNotificationStore((state) => state.clearAll)
  const addTransactionPending = useNotificationStore((state) => state.addTransactionPending)
  const updateTransactionSuccess = useNotificationStore((state) => state.updateTransactionSuccess)
  const updateTransactionError = useNotificationStore((state) => state.updateTransactionError)

  return {
    notifications,
    addNotification,
    removeNotification,
    clearAll,
    addTransactionPending,
    updateTransactionSuccess,
    updateTransactionError,
    
    // Convenience methods
    success: (title: string, message?: string) => 
      addNotification({ type: 'success', title, message }),
    error: (title: string, message?: string) => 
      addNotification({ type: 'error', title, message }),
    warning: (title: string, message?: string) => 
      addNotification({ type: 'warning', title, message }),
    info: (title: string, message?: string) => 
      addNotification({ type: 'info', title, message })
  }
}