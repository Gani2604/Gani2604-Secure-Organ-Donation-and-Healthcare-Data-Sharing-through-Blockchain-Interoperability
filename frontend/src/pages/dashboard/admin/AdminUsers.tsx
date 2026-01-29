import { UserManagement } from '@/components/admin/AdminComponents'

export function AdminUsers() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900">User Management</h1>
      <p className="text-gray-600">Manage users, roles, and permissions</p>
      <UserManagement />
    </div>
  )
}
