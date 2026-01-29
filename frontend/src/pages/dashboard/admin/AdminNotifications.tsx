import { NotificationManagement } from '@/components/admin/AdminComponents'

export default function AdminNotifications() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Notification Management</h1>
        <p className="text-gray-600 mt-2">
          Send platform-wide notifications and manage communication with users
        </p>
      </div>
      <NotificationManagement />
    </div>
  )
}
