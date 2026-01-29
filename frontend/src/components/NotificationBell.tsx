import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useWalletStore } from '@/store/walletStore'
import { apiService } from '@/services/api'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function NotificationBell() {
  const navigate = useNavigate()
  const { address } = useWalletStore()
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (address) {
      loadUnreadCount()
      // Poll for new notifications every 30 seconds
      const interval = setInterval(loadUnreadCount, 30000)
      return () => clearInterval(interval)
    }
  }, [address])

  const loadUnreadCount = async () => {
    if (!address || loading) return

    try {
      setLoading(true)
      const response = await apiService.getUnreadNotificationCount(address)
      
      if (response.success && response.data) {
        setUnreadCount(response.data.count)
      }
    } catch (err) {
      console.error('Error loading unread count:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleClick = () => {
    navigate('/dashboard/notifications')
  }

  if (!address) return null

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleClick}
      className="relative"
      title={`${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}`}
    >
      <Bell className="w-5 h-5" />
      {unreadCount > 0 && (
        <span className="absolute -top-1 -right-1 flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full animate-pulse">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </Button>
  )
}
