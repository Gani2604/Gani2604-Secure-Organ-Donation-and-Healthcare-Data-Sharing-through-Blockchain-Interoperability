import { useState, useEffect } from 'react'
import { useWalletStore } from '@/store/walletStore'
import { apiService } from '@/services/api'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Bell, 
  Check, 
  CheckCheck, 
  Trash2, 
  Heart, 
  FileText, 
  Lock, 
  Unlock, 
  Eye, 
  Megaphone,
  AlertCircle 
} from 'lucide-react'

interface Notification {
  _id: string
  recipientAddress: string
  type: string
  priority: string
  title: string
  message: string
  data?: any
  read: boolean
  actionUrl?: string
  actionLabel?: string
  expiresAt?: string
  createdAt: string
  updatedAt: string
}

export function NotificationsPage() {
  const { address } = useWalletStore()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [error, setError] = useState('')

  useEffect(() => {
    loadNotifications()
  }, [address, filter])

  const loadNotifications = async () => {
    if (!address) return

    try {
      setLoading(true)
      setError('')
      const response = await apiService.getNotifications(address, filter === 'unread')
      
      if (response.success && response.data) {
        setNotifications(response.data)
      }
    } catch (err: any) {
      console.error('Error loading notifications:', err)
      setError('Failed to load notifications')
    } finally {
      setLoading(false)
    }
  }

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      await apiService.markNotificationAsRead(notificationId)
      // Update local state
      setNotifications(prev =>
        prev.map(n => n._id === notificationId ? { ...n, read: true } : n)
      )
    } catch (err) {
      console.error('Error marking as read:', err)
    }
  }

  const handleMarkAllAsRead = async () => {
    if (!address) return

    try {
      await apiService.markAllNotificationsAsRead(address)
      // Update local state
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    } catch (err) {
      console.error('Error marking all as read:', err)
    }
  }

  const handleDelete = async (notificationId: string) => {
    try {
      await apiService.deleteNotification(notificationId)
      // Remove from local state
      setNotifications(prev => prev.filter(n => n._id !== notificationId))
    } catch (err) {
      console.error('Error deleting notification:', err)
    }
  }

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'ORGAN_MATCH':
        return <Heart className="w-5 h-5 text-red-500" />
      case 'REQUEST_STATUS':
        return <FileText className="w-5 h-5 text-blue-500" />
      case 'CONSENT_GRANTED':
        return <Unlock className="w-5 h-5 text-green-500" />
      case 'CONSENT_REVOKED':
        return <Lock className="w-5 h-5 text-gray-500" />
      case 'EHR_ACCESS':
        return <Eye className="w-5 h-5 text-purple-500" />
      case 'DONOR_PLEDGE':
        return <Heart className="w-5 h-5 text-pink-500" />
      case 'SYSTEM_ANNOUNCEMENT':
        return <Megaphone className="w-5 h-5 text-orange-500" />
      default:
        return <Bell className="w-5 h-5 text-gray-500" />
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'URGENT':
        return 'border-l-4 border-red-500 bg-red-50'
      case 'HIGH':
        return 'border-l-4 border-orange-500 bg-orange-50'
      case 'MEDIUM':
        return 'border-l-4 border-blue-500 bg-blue-50'
      default:
        return 'border-l-4 border-gray-300 bg-gray-50'
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const minutes = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days = Math.floor(diff / 86400000)

    if (minutes < 60) return `${minutes}m ago`
    if (hours < 24) return `${hours}h ago`
    if (days < 7) return `${days}d ago`
    return date.toLocaleDateString()
  }

  const unreadCount = notifications.filter(n => !n.read).length

  if (!address) {
    return (
      <div className="text-center py-12">
        <Bell className="w-16 h-16 mx-auto text-gray-400 mb-4" />
        <p className="text-gray-600">Please connect your wallet to view notifications</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Notifications</h1>
          <p className="text-gray-600">
            {unreadCount > 0 ? `You have ${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}` : 'All caught up!'}
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setFilter(filter === 'all' ? 'unread' : 'all')}
          >
            {filter === 'all' ? 'Show Unread' : 'Show All'}
          </Button>
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllAsRead}
            >
              <CheckCheck className="w-4 h-4 mr-2" />
              Mark All Read
            </Button>
          )}
        </div>
      </div>

      {error && (
        <Alert className="bg-red-50 border-red-200">
          <AlertCircle className="h-5 w-5 text-red-600" />
          <AlertDescription className="text-red-800">{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <Card>
          <CardContent className="py-12 text-center text-gray-500">
            Loading notifications...
          </CardContent>
        </Card>
      ) : notifications.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Bell className="w-16 h-16 mx-auto text-gray-400 mb-4" />
            <p className="text-gray-600">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => (
            <Card
              key={notification._id}
              className={`${getPriorityColor(notification.priority)} ${
                !notification.read ? 'shadow-md' : 'opacity-75'
              }`}
            >
              <CardContent className="p-4">
                <div className="flex items-start space-x-4">
                  <div className="flex-shrink-0 mt-1">
                    {getNotificationIcon(notification.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900">
                          {notification.title}
                          {!notification.read && (
                            <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                              New
                            </span>
                          )}
                        </h3>
                        <p className="text-sm text-gray-600 mt-1">
                          {notification.message}
                        </p>
                        <p className="text-xs text-gray-500 mt-2">
                          {formatDate(notification.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center space-x-2 ml-4">
                        {!notification.read && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleMarkAsRead(notification._id)}
                            title="Mark as read"
                          >
                            <Check className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(notification._id)}
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </div>

                    {notification.actionUrl && notification.actionLabel && (
                      <div className="mt-3">
                        <Button
                          size="sm"
                          onClick={() => window.location.href = notification.actionUrl!}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          {notification.actionLabel}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Test notification button (dev only) */}
      {process.env.NODE_ENV === 'development' && address && (
        <Card className="border-dashed border-2">
          <CardContent className="p-4">
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                try {
                  await apiService.createTestNotification(address)
                  loadNotifications()
                } catch (err) {
                  console.error('Error creating test notification:', err)
                }
              }}
            >
              <Bell className="w-4 h-4 mr-2" />
              Create Test Notification
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
