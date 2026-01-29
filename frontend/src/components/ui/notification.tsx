import { motion, AnimatePresence } from 'framer-motion'
import { X, CheckCircle, XCircle, AlertTriangle, Info, Loader2, ExternalLink } from 'lucide-react'
import { useNotifications, Notification, NotificationType } from '@/store/notificationStore'
import { cn } from '@/lib/utils'

const NotificationIcon = ({ type }: { type: NotificationType }) => {
  const icons = {
    success: CheckCircle,
    error: XCircle,
    warning: AlertTriangle,
    info: Info,
    pending: Loader2
  }
  
  const Icon = icons[type]
  return (
    <Icon 
      className={cn(
        'h-5 w-5 flex-shrink-0',
        type === 'pending' && 'animate-spin',
        type === 'success' && 'text-green-500',
        type === 'error' && 'text-red-500',
        type === 'warning' && 'text-yellow-500',
        type === 'info' && 'text-blue-500',
        type === 'pending' && 'text-blue-500'
      )}
    />
  )
}

const NotificationItem = ({ notification }: { notification: Notification }) => {
  const { removeNotification } = useNotifications()

  const getBackgroundColor = (type: NotificationType) => {
    const colors = {
      success: 'bg-green-50 border-green-200',
      error: 'bg-red-50 border-red-200',
      warning: 'bg-yellow-50 border-yellow-200',
      info: 'bg-blue-50 border-blue-200',
      pending: 'bg-blue-50 border-blue-200'
    }
    return colors[type]
  }

  const getTitleColor = (type: NotificationType) => {
    const colors = {
      success: 'text-green-800',
      error: 'text-red-800',
      warning: 'text-yellow-800',
      info: 'text-blue-800',
      pending: 'text-blue-800'
    }
    return colors[type]
  }

  const getMessageColor = (type: NotificationType) => {
    const colors = {
      success: 'text-green-700',
      error: 'text-red-700',
      warning: 'text-yellow-700',
      info: 'text-blue-700',
      pending: 'text-blue-700'
    }
    return colors[type]
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -50, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -50, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      className={cn(
        'relative rounded-lg border p-4 shadow-lg backdrop-blur-sm',
        getBackgroundColor(notification.type)
      )}
    >
      <div className="flex items-start">
        <NotificationIcon type={notification.type} />
        
        <div className="ml-3 flex-1">
          <h4 className={cn('text-sm font-medium', getTitleColor(notification.type))}>
            {notification.title}
          </h4>
          
          {notification.message && (
            <p className={cn('mt-1 text-sm', getMessageColor(notification.type))}>
              {notification.message}
            </p>
          )}
          
          {notification.txHash && (
            <div className="mt-2 flex items-center space-x-2">
              <code className="rounded bg-gray-100 px-2 py-1 text-xs text-gray-600">
                {notification.txHash.slice(0, 10)}...
              </code>
              {notification.action && (
                <button
                  onClick={notification.action.onClick}
                  className="flex items-center text-xs text-blue-600 hover:text-blue-800"
                >
                  <ExternalLink className="mr-1 h-3 w-3" />
                  {notification.action.label}
                </button>
              )}
            </div>
          )}
          
          {notification.blockNumber && (
            <p className="mt-1 text-xs text-gray-500">
              Block: {notification.blockNumber}
              {notification.gasUsed && ` • Gas: ${notification.gasUsed}`}
            </p>
          )}
        </div>

        <button
          onClick={() => removeNotification(notification.id)}
          className={cn(
            'ml-4 inline-flex h-5 w-5 items-center justify-center rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2',
            notification.type === 'success' && 'text-green-400 hover:text-green-600 focus:ring-green-500',
            notification.type === 'error' && 'text-red-400 hover:text-red-600 focus:ring-red-500',
            notification.type === 'warning' && 'text-yellow-400 hover:text-yellow-600 focus:ring-yellow-500',
            notification.type === 'info' && 'text-blue-400 hover:text-blue-600 focus:ring-blue-500',
            notification.type === 'pending' && 'text-blue-400 hover:text-blue-600 focus:ring-blue-500'
          )}
        >
          <span className="sr-only">Dismiss</span>
          <X className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  )
}

export const NotificationContainer = () => {
  const { notifications } = useNotifications()

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-end justify-start space-y-4 p-6">
      <AnimatePresence mode="popLayout">
        {notifications.map((notification) => (
          <div key={notification.id} className="pointer-events-auto">
            <NotificationItem notification={notification} />
          </div>
        ))}
      </AnimatePresence>
    </div>
  )
}

// Hook for easy notification usage
export const useToast = () => {
  const { success, error, warning, info, addTransactionPending, updateTransactionSuccess, updateTransactionError } = useNotifications()

  return {
    success,
    error,
    warning,
    info,
    pending: addTransactionPending,
    updateSuccess: updateTransactionSuccess,
    updateError: updateTransactionError
  }
}